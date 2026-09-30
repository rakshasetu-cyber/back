"""Generate explicitly synthetic, valid IKEv2 SA_INIT fixtures; never a live VPN."""
import json
import random
import struct
import sys
from pathlib import Path
from scapy.all import Ether, IP, UDP, Raw, wrpcap
from scapy.layers.ipsec import ESP


def ike_message(profile='secure', response=False, initiator=1):
    weak = profile == 'weak'
    specs = [(1, 3 if weak else 20, None if weak else 256), (2, 2 if weak else 5, None), (4, 2 if weak else 19, None)]
    if weak:
        specs.insert(2, (3, 2, None))
    transforms = b''
    for i, (kind, value, key) in enumerate(specs):
        attr = struct.pack('!HH', 0x800e, key) if key else b''
        transforms += struct.pack('!BBHBBH', 0 if i == len(specs)-1 else 3, 0, 8+len(attr), kind, 0, value)+attr
    proposal = struct.pack('!BBHBBBB', 0, 0, 8+len(transforms), 1, 1, 0, len(specs))+transforms
    sa = struct.pack('!BBH', 40, 0, 4+len(proposal))+proposal
    nonce = struct.pack('!BBH', 0, 0, 36)+bytes(range(32))
    body = sa+nonce
    return initiator.to_bytes(8,'big')+(2 if response else 0).to_bytes(8,'big')+bytes([33,0x20,34,0x20 if response else 0x08])+struct.pack('!II',0,28+len(body))+body


def generate_ipsec_pcap(filepath, profile='secure', packet_count=120):
    rng = random.Random(42)
    src, dst = '192.0.2.1', '198.51.100.1'
    packets = [Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP(src=src,dst=dst)/UDP(sport=500,dport=500)/Raw(ike_message(profile)),
               Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP(src=dst,dst=src)/UDP(sport=500,dport=500)/Raw(ike_message(profile,True))]
    for i in range(packet_count):
        packets.append(Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP(src=src if i%2 else dst,dst=dst if i%2 else src)/ESP(spi=100 if i%2 else 200,seq=i//2+1,data=rng.randbytes(rng.choice([80,240,800,1200]))))
    for i, packet in enumerate(packets):
        packet.time = 1700000000+i*.02
    Path(filepath).parent.mkdir(parents=True,exist_ok=True)
    wrpcap(str(filepath),packets)
    Path(str(filepath)+'.metadata.json').write_text(json.dumps({'synthetic':True,'profile':profile,'purpose':'Parser regression fixture; not model training evidence'}))


if __name__ == '__main__':
    generate_ipsec_pcap(sys.argv[1], sys.argv[2] if len(sys.argv)>2 else 'secure', int(sys.argv[3]) if len(sys.argv)>3 else 120)
