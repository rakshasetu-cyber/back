import type { Assessment, EngineSettings, ParsedFlow } from './contracts';
// Local assessment policy. A passing observable IKE proposal does not certify a VPN tunnel.
export function assessFlow(flow: ParsedFlow, policy: EngineSettings): Assessment {
  const result: Assessment = { scope: 'Observed IKE negotiation only', score: null, observedChecks: 0,
    unknownFields: ['CHILD_SA encryption', 'PFS', 'Authentication', 'Configured SA lifetime', 'Tunnel mode'], violations: [] };
  const add = (title: string, description: string, severity: 'High' | 'Medium' | 'Low', category: string) => {
    result.violations.push({ title, description, severity, category, recommendation: 'Review the observed negotiation against your approved VPN policy.' });
  };
  if (flow.protocol !== 'IKE') return result;
  if (flow.ikeVersion === 'IKEv1') {
    result.observedChecks++;
    add('IKEv1 observed', 'The packet header identifies IKEv1. Its negotiation payloads were not assessed.', 'Medium', 'IKE version');
  }
  const transforms = flow.selectedProposal?.transforms;
  if (transforms) {
    const enc = transforms.find(t => t.type === 1);
    const integrity = transforms.find(t => t.type === 3);
    const dh = transforms.find(t => t.type === 4);
    const prf = transforms.find(t => t.type === 2);
    if (enc && [2, 3, 11, 12, 20].includes(enc.id)) {
      result.observedChecks++;
      if ([2, 3, 11].includes(enc.id)) add('Legacy or null encryption selected', `IKE encryption transform ${enc.id} was selected.`, 'High', 'Encryption');
      if ([12, 20].includes(enc.id)) {
        if (enc.keyLength === null) result.unknownFields.push('AES key length');
        else {
          result.observedChecks++;
          if (enc.keyLength < policy.minAesKeyLength) add('AES key length below configured policy', `Observed ${enc.keyLength} bits; local policy requires ${policy.minAesKeyLength}.`, 'Medium', 'Key length');
        }
      }
    } else result.unknownFields.push('Encryption transform policy');
    if (integrity) {
      result.observedChecks++;
      if ([1, 2].includes(integrity.id)) add('Legacy integrity algorithm selected', `IKE integrity transform ${integrity.id} was selected.`, 'Medium', 'Integrity');
    }
    if (prf) {
      result.observedChecks++;
      if ([1, 2].includes(prf.id)) add('Legacy PRF selected', `IKE PRF transform ${prf.id} was selected.`, 'Medium', 'PRF');
    }
    if (dh && policy.flagLegacyDh) {
      result.observedChecks++;
      if ([1, 2, 5, 22].includes(dh.id)) add('Legacy DH group selected', `IKE DH group ${dh.id} was selected.`, 'Medium', 'DH Group');
      else if (![14, 15, 16, 17, 18, 19, 20, 21, 23, 24, 31, 32].includes(dh.id)) result.unknownFields.push('DH group policy');
    }
  } else result.unknownFields.push('Selected IKE proposal');
  if (result.observedChecks) result.score = Math.max(0, 100-result.violations.reduce((n, v) => n+(v.severity === 'High' ? 30 : 15), 0));
  return result;
}
