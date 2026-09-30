import csv
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'ml'))
from schema import FEATURES, FEATURE_VERSION
from train import train
from inference import predict


class ModelTests(unittest.TestCase):
    def test_grouped_training_and_portable_inference(self):
        # Synthetic rows only test plumbing, never a deployable accuracy claim.
        with tempfile.TemporaryDirectory() as folder:
            dataset=Path(folder)/'features.csv';model_path=Path(folder)/'test-model.json'
            with dataset.open('w',newline='') as f:
                writer=csv.DictWriter(f,fieldnames=['capture_hash','scenario','label','normal','feature_version']+FEATURES);writer.writeheader()
                for group in range(16):
                    for i in range(8):
                        normal=i<6
                        writer.writerow(dict(capture_hash=f'fixture-{group}',scenario=f'fixture-{group}',label='web' if i%2 else 'voice',normal=int(normal),feature_version=FEATURE_VERSION,
                            **{name:(10+group*.3+i%2*20+j*.1)*(1 if normal else 20) for j,name in enumerate(FEATURES)}))
            metrics=train(dataset,model_path,'test-only')
            groups=metrics['groups'];self.assertFalse(set(groups['train'])&set(groups['test']));self.assertFalse(set(groups['validation'])&set(groups['test']))
            model=json.loads(model_path.read_text());flow={'flowId':'fixture','features':{k:10. for k in FEATURES}}
            result=predict(model,flow);self.assertIn(result['predictedClass'],['web','voice']);self.assertTrue(0<=result['anomalyScore']<=1)
            model['features']=list(reversed(FEATURES))
            with self.assertRaises(ValueError):predict(model,flow)
    def test_training_rejects_insufficient_groups(self):
        with tempfile.TemporaryDirectory() as folder:
            dataset=Path(folder)/'features.csv';dataset.write_text('scenario,feature_version\none,1.0\n')
            with self.assertRaisesRegex(ValueError,'six'):train(dataset,Path(folder)/'model.json','test')


if __name__=='__main__':unittest.main()
