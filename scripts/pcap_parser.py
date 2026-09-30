"""Evidence-preserving IPsec parser. IKE_SA_INIT transforms describe IKE, not CHILD_SA."""
import argparse
import hashlib
import json
import math
import struct
import sys
from collections import Counter
from scapy import __version__
from scapy.all import PcapReader
from scapy.layers.inet import IP, UDP
from scapy.layers.inet6 import IPv6
from scapy.layers.ipsec import ESP, AH


def entropy(data):
    return -sum((n/len(data))*math.log2(n/len(data)) for n in Counter(data).values()) if data else None


def parse_proposals(body):
    proposals, offset = [], 0
    while offset < len(body):
        if offset+8 > len(body):
            raise ValueError('Truncated SA proposal')
        more, _, length, number, protocol, spi_size, count = struct.unpack('!BBHBBBB', body[offset:offset+8])
        if length < 8+spi_size or offset+length > len(body):
            raise ValueError('Invalid SA proposal length')
        end, pos, transforms = offset+length, offset+8+spi_size, []
        for _ in range(count):
            if pos+8 > end:
                raise ValueError('Truncated transform')
            next_t, _, size, kind, _, value = struct.unpack('!BBHBBH', body[pos:pos+8])
            if size < 8 or pos+size > end:
                raise ValueError('Invalid transform length')
            key_length, attr = None, pos+8
            while attr < pos+size:
                if attr+4 > pos+size:
                    raise ValueError('Truncated transform attribute')
                atype, avalue = struct.unpack('!HH', body[attr:attr+4])
                attr += 4
                if atype & 0x8000:
                    if atype & 0x7fff == 14:
                        key_length = avalue
                else:
                    if attr+avalue > pos+size:
                        raise ValueError('Invalid attribute length')
                    if atype == 14:
                        key_length = int.from_bytes(body[attr:attr+avalue], 'big')
                    attr += avalue
            transforms.append({'type': kind, 'id': value, 'keyLength': key_length})
            pos += size
            if next_t == 0 and len(transforms) != count:
                raise ValueError('Transform count mismatch')
        if pos != end:
            raise ValueError('Proposal length mismatch')
        proposals.append({'number': number, 'protocolId': protocol, 'transforms': transforms})
        offset = end
        if more == 0:
            if offset != len(body):
                raise ValueError('Trailing SA data')
            break
    return proposals


def parse_ike(data):
    if len(data) < 28:
        raise ValueError('Truncated IKE header')
    init, resp = data[:8].hex(), data[8:16].hex()
    payload, version, exchange, flags = data[16:20]
    message_id, length = struct.unpack('!II', data[20:28])
    if length < 28 or length > len(data) or version >> 4 not in (1, 2):
        raise ValueError('Invalid IKE header')
    result = {'initiatorSpi': init, 'responderSpi': resp, 'ikeVersion': f'IKEv{version >> 4}',
              'exchangeType': exchange, 'messageId': message_id, 'response': bool(flags & 0x20),
              'proposals': [], 'selectedProposal': None, 'notifications': []}
    if version >> 4 != 2 or exchange != 34:
        return result
    pos = 28
    while payload:
        if pos+4 > length:
            raise ValueError('Truncated IKE payload')
        next_payload, _, size = struct.unpack('!BBH', data[pos:pos+4])
        if size < 4 or pos+size > length:
            raise ValueError('Invalid IKE payload length')
        body = data[pos+4:pos+size]
        if payload == 33:
            result['proposals'].extend(parse_proposals(body))
        if payload == 41 and len(body) >= 4:
            result['notifications'].append(int.from_bytes(body[2:4], 'big'))
        pos += size
        payload = next_payload
    proposals = result['proposals']
    if result['response'] and len(proposals) == 1 and proposals[0]['protocolId'] == 1:
        kinds = [t['type'] for t in proposals[0]['transforms']]
        if len(kinds) == len(set(kinds)) and {1, 2, 4}.issubset(kinds):
            result['selectedProposal'] = proposals[0]
    return result


class Moments:
    def __init__(self):
        self.n, self.mean, self.m2 = 0, 0.0, 0.0
    def add(self, value):
        self.n += 1
        delta = value-self.mean
        self.mean += delta/self.n
        self.m2 += delta*(value-self.mean)
    def std(self):
        return math.sqrt(max(0, self.m2/self.n)) if self.n else 0


def parse_pcap(filepath, max_packets=1000000, max_flows=10000):
    flows, warnings = {}, Counter()
    totals = dict(ikePackets=0, espPackets=0, ahPackets=0, natKeepalives=0, malformedPackets=0)
    total_packets, total_bytes, truncated = 0, 0, False
    with open(filepath,'rb') as capture_file, PcapReader(capture_file) as reader:
        for idx, pkt in enumerate(reader, 1):
            if idx > max_packets:
                truncated = True
                break
            total_packets += 1
            total_bytes += len(pkt)
            ip = pkt.getlayer(IP) or pkt.getlayer(IPv6)
            if ip is None:
                continue
            src, dst = ip.src, ip.dst
            endpoints = sorted([src, dst])
            kind, spi, ike, payload, nat = None, None, None, b'', False
            try:
                if pkt.haslayer(ESP):
                    kind, spi, payload = 'ESP', f'0x{pkt[ESP].spi:08X}', bytes(pkt[ESP].data)
                    nat = bool(pkt.haslayer(UDP) and 4500 in (pkt[UDP].sport,pkt[UDP].dport))
                elif pkt.haslayer(AH):
                    kind, spi, payload = 'AH', f'0x{pkt[AH].spi:08X}', bytes(pkt[AH].payload)
                elif pkt.haslayer(UDP):
                    udp = pkt[UDP]
                    if not ({udp.sport, udp.dport} & {500, 4500}):
                        continue
                    data = bytes(udp.payload)
                    nat = 4500 in (udp.sport, udp.dport)
                    if nat and data == b'\xff':
                        totals['natKeepalives'] += 1
                        continue
                    if nat and not data.startswith(b'\0\0\0\0'):
                        if len(data) < 8:
                            raise ValueError('Truncated UDP-encapsulated ESP')
                        kind, spi, payload = 'ESP', f"0x{int.from_bytes(data[:4], 'big'):08X}", data[8:]
                    else:
                        ike = parse_ike(data[4:] if nat else data)
                        kind = 'IKE'
                else:
                    continue
            except (ValueError, IndexError, struct.error) as exc:
                totals['malformedPackets'] += 1
                warnings[str(exc)] += 1
                continue
            totals[{'ESP': 'espPackets', 'AH': 'ahPackets', 'IKE': 'ikePackets'}[kind]] += 1
            key = f"IKE:{endpoints}:{ike['initiatorSpi']}" if ike else f'{kind}:{src}:{dst}:{spi}'
            if key not in flows:
                if len(flows) >= max_flows:
                    warnings['Flow limit reached; additional flows omitted'] += 1
                    truncated = True
                    continue
                flows[key] = dict(sourceIp=src, destinationIp=dst, protocol=kind, ikeVersion='Unknown',
                    packetCount=0, byteCount=0, spis=[spi] if spi else [], ikeSpis=[], packetReferences=[],
                    selectedProposal=None, proposalPacket=None, proposalCount=0, negotiationFailureCount=0,
                    retransmissionCount=0, natT=nat, sampleHex=bytes(pkt)[:96].hex(' '), first=float(pkt.time),
                    last=float(pkt.time), previous=None, sizes=Moments(), iat=Moments(), entropy=Moments(),
                    hist=Counter(), messages=set(), reverseBytes=0)
            flow, timestamp = flows[key], float(pkt.time)
            flow['packetCount'] += 1
            flow['byteCount'] += len(pkt)
            flow['natT'] |= nat
            flow['first'], flow['last'] = min(flow['first'], timestamp), max(flow['last'], timestamp)
            if flow['previous'] is not None:
                if timestamp >= flow['previous']:
                    flow['iat'].add(timestamp-flow['previous'])
                else:
                    warnings['Out-of-order timestamps excluded from inter-arrival statistics'] += 1
            flow['previous'] = timestamp
            flow['sizes'].add(len(pkt))
            flow['hist'][len(pkt)] += 1
            if src != flow['sourceIp']:
                flow['reverseBytes'] += len(pkt)
            if len(flow['packetReferences']) < 20:
                flow['packetReferences'].append(idx)
            if payload:
                flow['entropy'].add(entropy(payload[:2048]))
            if ike:
                flow['ikeVersion'] = ike['ikeVersion']
                flow['ikeSpis'] = [ike['initiatorSpi'], ike['responderSpi']]
                marker = (src, ike['exchangeType'], ike['messageId'], ike['response'], hashlib.sha256(bytes(pkt[UDP].payload)).hexdigest())
                if marker in flow['messages']:
                    flow['retransmissionCount'] += 1
                elif len(flow['messages']) < 10000:
                    flow['messages'].add(marker)
                    flow['negotiationFailureCount'] += sum(n < 16384 for n in ike['notifications'])
                else:
                    warnings['Retransmission tracking limit reached'] += 1
                flow['proposalCount'] = max(flow['proposalCount'], len(ike['proposals']))
                if ike['selectedProposal']:
                    flow['selectedProposal'], flow['proposalPacket'] = ike['selectedProposal'], idx
                    flow['sampleHex'] = bytes(pkt)[:160].hex(' ')
    sessions = []
    for key, flow in flows.items():
        size, iat, ent = flow.pop('sizes'), flow.pop('iat'), flow.pop('entropy')
        hist = flow.pop('hist')
        duration = flow.pop('last')-flow.pop('first')
        flow.pop('previous')
        flow.pop('messages')
        reverse = flow.pop('reverseBytes')
        def percentile(q):
            target, count = max(1, math.ceil(q*size.n)), 0
            for value, n in sorted(hist.items()):
                count += n
                if count >= target:
                    return value
            return 0
        flow['flowId'] = hashlib.sha256(key.encode()).hexdigest()[:16]
        flow['avgEntropy'] = round(ent.mean, 4) if ent.n else None
        flow['avgPacketSize'] = round(size.mean, 4)
        flow['features'] = dict(packet_count=size.n, byte_count=flow['byteCount'], flow_duration=duration,
            packet_size_mean=size.mean, packet_size_std=size.std(), packet_size_p25=percentile(.25),
            packet_size_p50=percentile(.5), packet_size_p75=percentile(.75), inter_arrival_mean=iat.mean,
            inter_arrival_std=iat.std(), entropy_mean=ent.mean if ent.n else 0, entropy_observed=int(ent.n > 0),
            packets_per_second=size.n/duration if duration > 0 else 0, reverse_byte_ratio=reverse/flow['byteCount'],
            retransmission_count=flow['retransmissionCount'], failure_count=flow['negotiationFailureCount'])
            
        # AI ML Integration & Continual Learning
        try:
            import os, joblib, csv
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            models_dir = os.path.join(base_dir, 'models')
            real_data_path = os.path.join(base_dir, 'data', 'real_traffic_data.csv')
            
            x_features = [[flow['avgPacketSize'], flow['avgEntropy'] or 0.0, size.n, flow['features']['byte_count']]]
            
            # Save to real training dataset
            file_exists = os.path.isfile(real_data_path)
            with open(real_data_path, 'a', newline='') as f:
                writer = csv.writer(f)
                if not file_exists:
                    writer.writerow(['avg_packet_size', 'avg_entropy', 'packet_count', 'byte_count'])
                writer.writerow(x_features[0])

            # Classify traffic type (Supervised)
            classifier_path = os.path.join(models_dir, 'traffic_model.pkl')
            if os.path.exists(classifier_path):
                ml_model = joblib.load(classifier_path)
                flow['predictedClass'] = ml_model.predict(x_features)[0]
                flow['confidence'] = float(max(ml_model.predict_proba(x_features)[0]))
                
            # Detect Anomalies based on learned baseline (Unsupervised)
            anomaly_path = os.path.join(models_dir, 'anomaly_model.pkl')
            if os.path.exists(anomaly_path):
                anomaly_model = joblib.load(anomaly_path)
                # Predict returns 1 for normal, -1 for anomaly
                is_anomaly = anomaly_model.predict(x_features)[0] == -1
                score = float(anomaly_model.score_samples(x_features)[0]) # Negative score
                flow['isAnomaly'] = bool(is_anomaly)
                flow['anomalyScore'] = score
        except Exception as e:
            pass

        sessions.append(flow)
    return dict(success=True, parserVersion='3.0.0', scapyVersion=__version__, totalPackets=total_packets,
        totalBytes=total_bytes, truncated=truncated, limits=dict(maxPackets=max_packets, maxFlows=max_flows),
        ipsecTelemetry=totals, warnings=[f'{m} ({n})' for m, n in warnings.items()],
        limitations=['IKEv1 payloads are not decoded.',
            'Encrypted IKE_AUTH/CHILD_SA parameters, PFS, authentication and configured lifetime remain unknown.',
            'ESP/AH flows are directional SPI observations; they are not assumed to belong to an IKE session.',
            'Fragment reassembly is not performed; incomplete negotiations may remain unknown.'], sessions=sessions)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('filepath')
    cli.add_argument('max_packets', type=int, nargs='?', default=1000000)
    args = cli.parse_args()
    try:
        print(json.dumps(parse_pcap(args.filepath, args.max_packets), allow_nan=False))
    except Exception as exc:
        print(json.dumps(dict(success=False, error=str(exc))))
        sys.exit(1)
