import { estimator } from "./pose";
async function initialize() {
  const model = await estimator();
  self.onmessage = ({ data }: { data: { bitmap: ImageBitmap; t: number } }) => {
    try {
      self.postMessage({ people: model.detect(data.bitmap, data.t) });
    } catch {
      self.postMessage({ failed: true });
    } finally {
      data.bitmap.close();
    }
  };
  self.postMessage({ ready: true });
}
initialize().catch(() => self.postMessage({ failed: true }));
