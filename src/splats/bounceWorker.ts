import { buildBounce, type BounceInput } from './bounceField.ts';

self.onmessage = (event: MessageEvent<BounceInput>) => {
  const result=buildBounce(event.data);
  self.postMessage(result,{transfer: result ? [result.rgba.buffer,result.normals.buffer] : []});
};
