"""Train grouped Random Forest + Isolation Forest baselines; save safe JSON and held-out metrics."""
import argparse
import csv
import json
import time
from datetime import datetime, timezone
from pathlib import Path
import numpy as np
from sklearn.ensemble import RandomForestClassifier, IsolationForest
from sklearn.model_selection import GroupShuffleSplit
from sklearn.metrics import classification_report, confusion_matrix, f1_score, precision_recall_fscore_support
from schema import FEATURES, FEATURE_VERSION


def tree_json(estimator, classifier=False):
    t=estimator.tree_
    result=dict(left=t.children_left.tolist(),right=t.children_right.tolist(),feature=t.feature.tolist(),threshold=t.threshold.tolist(),samples=t.n_node_samples.tolist())
    if classifier:
        result['values']=t.value[:,0,:].tolist()
    return result


def train(dataset, output, version):
    with open(dataset,newline='') as f:
        rows=list(csv.DictReader(f))
    if not rows or any(r['feature_version'] != FEATURE_VERSION for r in rows):
        raise ValueError('Missing rows or incompatible schema')
    groups=np.array([r['scenario'] for r in rows])
    if len(set(groups)) < 6:
        raise ValueError('At least six independent scenario groups are required')
    ownership={}
    for r in rows:
        if r['capture_hash'] in ownership and ownership[r['capture_hash']] != r['scenario']:
            raise ValueError('A capture cannot span scenario groups')
        ownership[r['capture_hash']]=r['scenario']
    x=np.array([[float(r[k]) for k in FEATURES] for r in rows]); y=np.array([r['label'] for r in rows]); normal=np.array([r['normal']=='1' for r in rows])
    if not np.isfinite(x).all() or len(set(y))<2:
        raise ValueError('Finite features and at least two traffic classes are required')
    split=GroupShuffleSplit(n_splits=1,test_size=.25,random_state=42)
    remaining,test=next(split.split(x,y,groups))
    subtrain,subval=next(GroupShuffleSplit(n_splits=1,test_size=.25,random_state=43).split(x[remaining],y[remaining],groups[remaining]))
    train_idx,val=remaining[subtrain],remaining[subval]
    if set(y[train_idx]) != set(y):
        raise ValueError('Training split lacks a class; collect more independent scenarios')
    normal_train=train_idx[normal[train_idx]]; normal_val=val[normal[val]]
    if len(normal_train)<4 or len(normal_val)<2:
        raise ValueError('Insufficient known-normal training or validation flows')
    rf=RandomForestClassifier(n_estimators=80,max_depth=10,class_weight='balanced',random_state=42,n_jobs=1).fit(x[train_idx],y[train_idx])
    isolation=IsolationForest(n_estimators=80,max_samples=min(256,len(normal_train)),random_state=42,n_jobs=1).fit(x[normal_train])
    threshold=float(np.quantile(-isolation.score_samples(x[normal_val]),.95))
    started=time.perf_counter(); pred=rf.predict(x[test]); anomaly=-isolation.score_samples(x[test]); elapsed=(time.perf_counter()-started)*1000/len(test)
    truth=~normal[test]; detected=anomaly>threshold
    metrics={'traffic':classification_report(y[test],pred,zero_division=0,output_dict=True),
        'macroF1':float(f1_score(y[test],pred,average='macro',zero_division=0)),
        'confusionMatrix':confusion_matrix(y[test],pred,labels=rf.classes_).tolist(),
        'anomalyFalsePositiveRate':float(detected[normal[test]].mean()) if normal[test].any() else None,
        'anomalyPrecisionRecallF1':list(map(float,precision_recall_fscore_support(truth,detected,average='binary',zero_division=0)[:3])),
        'inferenceMsPerFlow':elapsed,'testRows':len(test),
        'groups':{name:sorted(set(groups[index])) for name,index in [('train',train_idx),('validation',val),('test',test)]},
        'note':'Held-out scenario results only. Vote shares are uncalibrated; no production accuracy guarantee.'}
    model={'modelVersion':version,'featureVersion':FEATURE_VERSION,'features':FEATURES,'trainedAt':datetime.now(timezone.utc).isoformat(),
        'classes':rf.classes_.tolist(),'classifier':[tree_json(t,True) for t in rf.estimators_],
        'anomaly':[tree_json(t) for t in isolation.estimators_],'maxSamples':int(isolation.max_samples_), 'threshold':threshold,
        'normalMean':x[normal_train].mean(axis=0).tolist(),'normalStd':x[normal_train].std(axis=0).tolist(),'metrics':metrics}
    # Verify portable inference matches the reference models before writing the artifact.
    from inference import predict
    for index in test:
        result=predict(model,{'flowId':'check','features':dict(zip(FEATURES,x[index]))})
        expected=float(-isolation.score_samples(x[index:index+1])[0])
        if abs(result['anomalyScore']-expected)>1e-8 or result['predictedClass']!=rf.predict(x[index:index+1])[0]:
            raise ValueError('Portable inference parity check failed')
    output=Path(output);output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(model,allow_nan=False))
    output.with_suffix('.metrics.json').write_text(json.dumps(metrics,indent=2))
    return metrics


if __name__ == '__main__':
    cli=argparse.ArgumentParser();cli.add_argument('dataset');cli.add_argument('output');cli.add_argument('--version',required=True);args=cli.parse_args()
    print(json.dumps(train(args.dataset,args.output,args.version),indent=2))
