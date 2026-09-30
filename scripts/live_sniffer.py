"""Bounded live capture worker. JSON-lines progress; stdin 'stop' closes the capture."""
import argparse
import json
import queue
import sys
import threading
import time
from scapy.all import AsyncSniffer, PcapWriter, conf


def interfaces():
    if sys.platform == 'win32' and not conf.use_pcap:
        raise RuntimeError('Npcap is unavailable. Install Npcap from npcap.com and restart the application to enable live capture.')
    return [{'id': str(i.network_name), 'name': str(i.description or i.name)} for i in conf.ifaces.values()]


def capture(interface, output, seconds, packet_limit, byte_limit):
    if interface not in {i['id'] for i in interfaces()}:
        raise ValueError('Choose an available capture interface')
    packets=queue.Queue(maxsize=512); stop=threading.Event(); dropped=0
    def enqueue(packet):
        nonlocal dropped
        try: packets.put_nowait(packet)
        except queue.Full: dropped+=1
    def listen():
        for line in sys.stdin:
            if line.strip()=='stop': stop.set(); return
    threading.Thread(target=listen,daemon=True).start()
    writer=PcapWriter(output,sync=True)
    sniffer=AsyncSniffer(iface=interface,filter='ip proto 50 or ip proto 51 or ip6 proto 50 or ip6 proto 51 or udp port 500 or udp port 4500',store=False,prn=enqueue)
    count,size=0,0; started=time.monotonic(); last=0
    try:
        sniffer.start()
        while not stop.is_set() and time.monotonic()-started<seconds and count<packet_limit and size<byte_limit:
            if getattr(sniffer,'exception',None): raise sniffer.exception
            try:
                packet=packets.get(timeout=.2)
                if size+len(packet)>byte_limit: break
                writer.write(packet);count+=1;size+=len(packet)
            except queue.Empty: pass
            if time.monotonic()-last>=1:
                print(json.dumps(dict(status='capturing',packetCount=count,bytes=size,droppedUserspace=dropped,kernelDrops=None)),flush=True)
                last=time.monotonic()
    finally:
        if sniffer.running: sniffer.stop()
        writer.close()
    if getattr(sniffer,'exception',None): raise sniffer.exception
    print(json.dumps(dict(status='finished',packetCount=count,bytes=size,droppedUserspace=dropped,kernelDrops=None,stopped=stop.is_set())),flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--list',action='store_true');parser.add_argument('--interface');parser.add_argument('--output');parser.add_argument('--seconds',type=int,default=30);parser.add_argument('--packets',type=int,default=10000);parser.add_argument('--bytes',type=int,default=25000000);args=parser.parse_args()
    try:
        if args.list: print(json.dumps(interfaces()))
        else:
            if not 1<=args.seconds<=60 or not 1<=args.packets<=100000 or not 1<=args.bytes<=50000000: raise ValueError('Capture limits out of range')
            capture(args.interface,args.output,args.seconds,args.packets,args.bytes)
    except Exception as exc:
        print(json.dumps({'status':'failed','error':str(exc)+' (Check Npcap/libpcap installation and capture permissions.)'}),flush=True);sys.exit(1)
