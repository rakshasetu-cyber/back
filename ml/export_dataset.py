"""Export ESP flow features from a labelled scenario manifest, without guessing labels."""
import argparse
import csv
import hashlib
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from pcap_parser import parse_pcap
from schema import FEATURES, FEATURE_VERSION


def export(manifest_path, output):
    manifest_path, output = Path(manifest_path), Path(output)
    manifest = json.loads(manifest_path.read_text())
    rows, hashes = [], set()
    for entry in manifest['captures']:
        for field in ['path','scenario','label','normal','labelSource']:
            if field not in entry:
                raise ValueError(f'Missing manifest field: {field}')
        if type(entry['normal']) is not bool or not entry['scenario'] or not entry['labelSource']:
            raise ValueError('Scenario, boolean normal flag and label provenance are required')
        capture = (manifest_path.parent/entry['path']).resolve()
        digest = hashlib.sha256(capture.read_bytes()).hexdigest()
        if digest in hashes:
            raise ValueError('Duplicate capture content; avoid dataset leakage')
        hashes.add(digest)
        parsed = parse_pcap(capture)
        if parsed['truncated'] or parsed['ipsecTelemetry']['malformedPackets']:
            raise ValueError(f'Capture must be complete and well formed: {capture.name}')
        for flow in parsed['sessions']:
            if flow['protocol'] != 'ESP':
                continue
            rows.append(dict(capture_hash=digest,scenario=str(entry['scenario']),label=str(entry['label']),
                normal=int(entry['normal']),label_source=str(entry['labelSource']),feature_version=FEATURE_VERSION,**flow['features']))
    if not rows:
        raise ValueError('No ESP flows available')
    output.parent.mkdir(parents=True,exist_ok=True)
    with output.open('w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=['capture_hash','scenario','label','normal','label_source','feature_version']+FEATURES)
        writer.writeheader(); writer.writerows(rows)
    output.with_suffix('.metadata.json').write_text(json.dumps({'featureVersion':FEATURE_VERSION,'features':FEATURES,'rows':len(rows),'captures':len(hashes),'manifest':str(manifest_path)},indent=2))
    return len(rows)


if __name__ == '__main__':
    cli=argparse.ArgumentParser();cli.add_argument('manifest');cli.add_argument('output');args=cli.parse_args()
    print(f'Exported {export(args.manifest,args.output)} ESP flows')
