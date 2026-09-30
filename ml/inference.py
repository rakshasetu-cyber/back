"""Portable JSON forest inference: no pickle/joblib deserialization."""
import json
import math
import sys
from pathlib import Path
from schema import FEATURES, FEATURE_VERSION


def leaf(tree, values):
    index, depth = 0, 0
    for _ in range(len(tree['left'])+1):
        if tree['left'][index] == -1:
            return index, depth
        index = tree['left'][index] if values[tree['feature'][index]] <= tree['threshold'][index] else tree['right'][index]
        depth += 1
    raise ValueError('Invalid tree cycle')


def average_path(n):
    return 0 if n<=1 else 1 if n==2 else 2*(math.log(n-1)+0.5772156649015329)-2*(n-1)/n


def predict(model, flow):
    if model['featureVersion'] != FEATURE_VERSION or model['features'] != FEATURES:
        raise ValueError('Feature schema mismatch')
    values=[float(flow['features'][k]) for k in FEATURES]
    if not all(math.isfinite(v) for v in values):
        raise ValueError('Non-finite feature')
    votes=[0.0]*len(model['classes'])
    for tree in model['classifier']:
        node,_=leaf(tree,values)
        counts=tree['values'][node]
        for i,n in enumerate(counts):
            votes[i] += n/sum(counts)/len(model['classifier'])
    selected=max(range(len(votes)),key=votes.__getitem__)
    depths=[]
    for tree in model['anomaly']:
        node,depth=leaf(tree,values)
        depths.append(depth+average_path(tree['samples'][node]))
    denominator=average_path(model['maxSamples'])
    score=2**(-sum(depths)/len(depths)/denominator) if denominator else .5
    deviations=sorted(((abs(v-m)/max(s,1e-9),k,v,m) for k,v,m,s in zip(FEATURES,values,model['normalMean'],model['normalStd'])),reverse=True)
    return {'flowId':flow['flowId'],'predictedClass':model['classes'][selected],'confidence':votes[selected],
            'anomalyScore':score,'isAnomaly':score>model['threshold'],
            'mainFactors':[f'{k}: {v:.3g} (training baseline mean {m:.3g}; descriptive deviation, not causal attribution)' for _,k,v,m in deviations[:3]]}


def infer(model_path, capture, max_packets=1000000):
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
    from pcap_parser import parse_pcap
    if Path(model_path).stat().st_size > 50*1024*1024:
        raise ValueError('Model exceeds size limit')
    model=json.loads(Path(model_path).read_text())
    return {'available':True,'modelVersion':model['modelVersion'],'predictions':[predict(model,f) for f in parse_pcap(capture,max_packets)['sessions'] if f['protocol']=='ESP']}


if __name__ == '__main__':
    print(json.dumps(infer(sys.argv[1],sys.argv[2],int(sys.argv[3]) if len(sys.argv)>3 else 1000000),allow_nan=False))
