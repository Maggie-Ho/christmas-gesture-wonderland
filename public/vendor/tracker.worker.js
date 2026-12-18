import { FilesetResolver, HandLandmarker } from './mediapipe/vision_bundle.mjs';

let detector = null;

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      const wasmRoot = new URL('./mediapipe/', import.meta.url).href.replace(/\/$/, '');
      const modelAssetPath = new URL('./mediapipe/hand_landmarker.task', import.meta.url).href;
      const files = await FilesetResolver.forVisionTasks(wasmRoot, true);
      detector = await HandLandmarker.createFromOptions(files, {
        baseOptions: {
          modelAssetPath,
          delegate: 'CPU'
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.65
      });
      self.postMessage({ type: 'ready' });
    } catch (error) {
      self.postMessage({
        type: 'error',
        message: String(error?.message || error || 'HandLandmarker init failed')
      });
    }
    return;
  }

  if (data.type === 'frame') {
    const start = performance.now();
    try {
      if (!detector) {
        self.postMessage({ type: 'error', message: 'Detector not initialized' });
        return;
      }
      const result = detector.detectForVideo(data.frame, data.timestamp);
      self.postMessage({
        type: 'result',
        landmarks: result.landmarks || [],
        handedness: result.handedness || [],
        elapsed: performance.now() - start
      });
    } catch (error) {
      self.postMessage({
        type: 'error',
        message: String(error?.message || error || 'Frame inference error')
      });
    } finally {
      data.frame?.close?.();
    }
  }
};
