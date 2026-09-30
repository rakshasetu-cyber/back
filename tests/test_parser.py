import json
import struct
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from scapy.all import Ether, IP, IPv6, UDP, TCP, Raw, wrpcap, PcapNgWriter
from scapy.layers.ipsec import ESP, AH
from pcap_parser import parse_pcap, parse_ike
from generate_sample_pcap import generate_ipsec_pcap, ike_message


class ParserTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.file=Path(self.tmp.name)/'capture.pcap'
    def parse(self,packets,limit=1000000):
        for i,p in enumerate(packets): p.time=1700000000+i*.01
        wrpcap(str(self.file),packets)
        return parse_pcap(self.file,limit)
    def test_valid_selected_ike_proposal_and_evidence(self):
        generate_ipsec_pcap(self.file,'secure',20)
        result=parse_pcap(self.file)
        self.assertEqual(result['totalPackets'],22)
        self.assertEqual(len(result['sessions']),3)
        flow=next(s for s in result['sessions'] if s['protocol']=='IKE')
        self.assertEqual(flow['proposalPacket'],2)
        self.assertEqual(flow['selectedProposal']['transforms'][0]['keyLength'],256)
        self.assertEqual(result,parse_pcap(self.file))
    def test_offered_proposal_is_not_selected(self):
        self.assertIsNone(parse_ike(ike_message())['selectedProposal'])
    def test_non_ipsec_is_not_a_vpn_session(self):
        result=self.parse([Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/TCP()/Raw(b'hello')])
        self.assertEqual(result['sessions'],[])
    def test_nat_t_ike_version_offset(self):
        result=self.parse([Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/UDP(sport=4500,dport=4500)/Raw(b'\0'*4+ike_message(response=True))])
        self.assertEqual(result['sessions'][0]['ikeVersion'],'IKEv2')
        self.assertTrue(result['sessions'][0]['natT'])
    def test_udp_esp_not_ike_and_keepalive(self):
        result=self.parse([Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/UDP(sport=4500,dport=4500)/Raw(struct.pack('!II',123,1)+bytes(range(32))),Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/UDP(sport=4500,dport=4500)/Raw(b'\xff')])
        self.assertEqual(result['ipsecTelemetry']['espPackets'],1)
        self.assertEqual(result['ipsecTelemetry']['ikePackets'],0)
        self.assertEqual(result['ipsecTelemetry']['natKeepalives'],1)
        self.assertEqual(result['sessions'][0]['spis'],['0x0000007B'])
        self.assertTrue(result['sessions'][0]['natT'])
    def test_multiple_ike_sessions_same_endpoints(self):
        result=self.parse([Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/UDP(sport=500,dport=500)/Raw(ike_message(initiator=i)) for i in [1,2]])
        self.assertEqual(len(result['sessions']),2)
    def test_ipv6_esp_and_ah(self):
        result=self.parse([Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IPv6(src='2001:db8::1',dst='2001:db8::2')/ESP(spi=5,seq=1,data=b'abcdef'),Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/AH(spi=6,seq=1,payloadlen=4,icv=b'0'*12)/Raw(b'abc')])
        self.assertEqual(result['ipsecTelemetry']['espPackets'],1)
        self.assertEqual(result['ipsecTelemetry']['ahPackets'],1)
    def test_limit_is_explicit(self):
        result=self.parse([Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/ESP(spi=1,seq=i,data=b'abc') for i in range(8)],3)
        self.assertTrue(result['truncated']);self.assertEqual(result['totalPackets'],3)
    def test_pcapng(self):
        with PcapNgWriter(str(self.file)) as writer: writer.write(Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/ESP(spi=77,seq=1,data=b'abc'))
        self.assertEqual(parse_pcap(self.file)['sessions'][0]['spis'],['0x0000004D'])
    def test_bad_capture_fails(self):
        self.file.write_bytes(b'not a capture')
        with self.assertRaises(Exception):parse_pcap(self.file)
    def test_malformed_ike_does_not_create_fake_session(self):
        result=self.parse([Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/UDP(sport=500,dport=500)/Raw(b'bad')])
        self.assertEqual(result['sessions'],[]);self.assertEqual(result['ipsecTelemetry']['malformedPackets'],1)
    def test_no_fake_spi_for_ike(self):
        result=self.parse([Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/UDP(sport=500,dport=500)/Raw(ike_message())])
        self.assertEqual(result['sessions'][0]['spis'],[])
        self.assertIsNone(result['sessions'][0]['avgEntropy'])
    def test_retransmission(self):
        packet=Ether(src='02:00:00:00:00:01',dst='02:00:00:00:00:02')/IP()/UDP(sport=500,dport=500)/Raw(ike_message())
        result=self.parse([packet,packet.copy()]);self.assertEqual(result['sessions'][0]['retransmissionCount'],1)


if __name__=='__main__':unittest.main()
