export interface GyroState {
  alpha: number;
  beta: number;
  gamma: number;
  active: boolean;
}

export interface CameraSession {
  stream: MediaStream | null;
  video: HTMLVideoElement | null;
  error: string | null;
  facing: "environment" | "user";
}

type OrientationPermission = "granted" | "denied";

interface DeviceOrientationEventiOS {
  requestPermission?: () => Promise<OrientationPermission>;
}

export async function requestGyroPermission(): Promise<boolean> {
  const ctor = DeviceOrientationEvent as unknown as DeviceOrientationEventiOS;
  if (typeof ctor.requestPermission === "function") {
    try {
      const result = await ctor.requestPermission();
      return result === "granted";
    } catch {
      return false;
    }
  }
  return typeof window !== "undefined" && "DeviceOrientationEvent" in window;
}

export function listenGyro(state: GyroState): () => void {
  const handler = (event: DeviceOrientationEvent): void => {
    if (event.alpha === null || event.beta === null || event.gamma === null) {
      return;
    }
    state.alpha = event.alpha;
    state.beta = event.beta;
    state.gamma = event.gamma;
    state.active = true;
  };
  window.addEventListener("deviceorientation", handler);
  return () => window.removeEventListener("deviceorientation", handler);
}

function cameraErrorName(error: unknown): string {
  return error instanceof DOMException ? error.name : "";
}

function shouldRetryCamera(error: unknown): boolean {
  const name = cameraErrorName(error);
  return name === "OverconstrainedError" || name === "NotFoundError" || name === "ConstraintNotSatisfiedError";
}

async function requestStream(constraints: MediaStreamConstraints): Promise<MediaStream> {
  let timedOut = false;
  const streamPromise = navigator.mediaDevices.getUserMedia(constraints).then((stream) => {
    if (timedOut) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error("Camera request timed out");
    }
    return stream;
  });
  try {
    return await Promise.race([
      streamPromise,
      new Promise<never>((_, reject) => {
        window.setTimeout(() => {
          timedOut = true;
          reject(new Error("Camera request timed out"));
        }, 20000);
      }),
    ]);
  } catch (error) {
    timedOut = true;
    throw error;
  }
}

export async function startCamera(
  video: HTMLVideoElement,
  facing: "environment" | "user" = "environment",
): Promise<CameraSession> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { stream: null, video, error: "Camera API unavailable", facing };
  }
  const attempts: MediaStreamConstraints[] = [
    { audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } } },
    { audio: false, video: { facingMode: facing } },
    { audio: false, video: true },
  ];
  let lastError = "Camera permission denied";
  for (const constraints of attempts) {
    try {
      const stream = await requestStream(constraints);
      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      video.muted = true;
      await Promise.race([
        video.play(),
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 1500);
        }),
      ]);
      return { stream, video, error: null, facing };
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Camera permission denied";
      if (!shouldRetryCamera(error)) break;
    }
  }
  return { stream: null, video, error: lastError, facing };
}

export async function startEnvironmentCamera(video: HTMLVideoElement): Promise<CameraSession> {
  return startCamera(video, "environment");
}

export function stopCamera(session: CameraSession): void {
  session.stream?.getTracks().forEach((track) => track.stop());
  if (session.video) {
    session.video.srcObject = null;
  }
  session.stream = null;
}

export function gyroToYawPitch(state: GyroState): { yaw: number; pitch: number } {
  const yaw = THREE_DEG * state.alpha;
  const pitch = THREE_DEG * (state.beta - 90);
  return { yaw: -yaw, pitch: Math.max(-1.1, Math.min(1.1, pitch)) };
}

const THREE_DEG = Math.PI / 180;
