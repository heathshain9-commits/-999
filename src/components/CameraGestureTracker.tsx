import React, { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

interface CameraGestureTrackerProps {
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onActivateIndicator: (offset: number) => void;
  onHandMove?: (x: number, y: number) => void;
  sensitivity?: number; // 0.1 to 1.0 (default 0.5)
  inline?: boolean;
  className?: string;
  isActive?: boolean;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

export const CameraGestureTracker: React.FC<CameraGestureTrackerProps> = ({ 
  onSwipeLeft, 
  onSwipeRight,
  onActivateIndicator,
  onHandMove,
  sensitivity = 0.5,
  inline = false,
  className,
  isActive = true
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const xHistory = useRef<number[]>([]);
  const trailPoints = useRef<TrailPoint[]>([]);
  const cooldown = useRef<number>(0);
  const requestRef = useRef<number>(0);
  const lastDetectedTime = useRef<number>(0);
  const lastOffsetTracked = useRef<number>(0); // Store last offset for deduping
  const [hasCamera, setHasCamera] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const latestOnSwipeLeft = useRef(onSwipeLeft);
  const latestOnSwipeRight = useRef(onSwipeRight);
  const latestOnActivateIndicator = useRef(onActivateIndicator);
  const latestOnHandMove = useRef(onHandMove);

  useEffect(() => {
    latestOnSwipeLeft.current = onSwipeLeft;
    latestOnSwipeRight.current = onSwipeRight;
    latestOnActivateIndicator.current = onActivateIndicator;
    latestOnHandMove.current = onHandMove;
  }, [onSwipeLeft, onSwipeRight, onActivateIndicator, onHandMove]);

  useEffect(() => {
    // Set up canvas size
    const resizeCanvas = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    let handLandmarker: HandLandmarker | null = null;
    let isComponentMounted = true;
    let stream: MediaStream | null = null;
    let lastVideoTime = -1;

    const initCamera = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );
        handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 1
        });

        if (!isComponentMounted) return;

        if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error("getUserMedia is not supported or restricted in this environment");
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 }
        }).catch((err) => {
          throw err;
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            if (videoRef.current) {
              videoRef.current.play()
                .then(() => {
                  if (isComponentMounted) setHasCamera(true);
                  predictWebcam();
                })
                .catch((playErr) => {
                  console.warn("Camera video play was prevented or paused:", playErr);
                  if (isComponentMounted) setHasCamera(true);
                  predictWebcam();
                });
            }
          };
        }
      } catch (err) {
        console.warn("Camera media initialization handled gracefully:", err);
        if (isComponentMounted) setErrorMsg("请允许摄像头权限 / Camera unavailable");
      }
    };

    const drawTrail = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
      ctx.clearRect(0, 0, width, height);
      if (trailPoints.current.length < 2) return;

      ctx.beginPath();
      // Use bezier curves to smooth the trail
      ctx.moveTo(trailPoints.current[0].x, trailPoints.current[0].y);
      for (let i = 1; i < trailPoints.current.length - 1; i++) {
        const xc = (trailPoints.current[i].x + trailPoints.current[i + 1].x) / 2;
        const yc = (trailPoints.current[i].y + trailPoints.current[i + 1].y) / 2;
        ctx.quadraticCurveTo(trailPoints.current[i].x, trailPoints.current[i].y, xc, yc);
      }
      const last = trailPoints.current[trailPoints.current.length - 1];
      ctx.lineTo(last.x, last.y);
      
      const gradient = ctx.createLinearGradient(
        trailPoints.current[0].x, trailPoints.current[0].y,
        last.x, last.y
      );
      gradient.addColorStop(0, "rgba(219, 250, 32, 0)");  // Fades out
      gradient.addColorStop(1, "rgba(219, 250, 32, 0.4)"); // Bright #dbfa20

      ctx.strokeStyle = gradient;
      ctx.lineWidth = 18;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      // Add a subtle bloom/glow
      ctx.shadowColor = "rgba(219, 250, 32, 0.6)";
      ctx.shadowBlur = 15;
      
      ctx.stroke();

      // Reset shadow for next draw
      ctx.shadowBlur = 0;
    };

    const predictWebcam = () => {
      if (!isComponentMounted || !videoRef.current || !handLandmarker) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      

      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        
        const now = Date.now();
        const results = handLandmarker.detectForVideo(video, performance.now());
        
        if (results.landmarks && results.landmarks.length > 0) {
          lastDetectedTime.current = now;
          const landmarks = results.landmarks[0];
          // Use index finger tip (landmark 8) or center of palm (landmark 9)
          const focalPoint = landmarks[9]; 
          
          if (canvas) {
            // NOTE: Webcams often show a mirrored image natively, so we flip X
            // Assuming x=0 is left of camera image, x=1 is right. So user's right hand moves left in image.
            const screenX = (1 - focalPoint.x) * canvas.width;
            const screenY = focalPoint.y * canvas.height;
            
            trailPoints.current.push({ x: screenX, y: screenY, age: 0 });
            if (latestOnHandMove.current && isActive) {
               // Normalize to 0..1 for easier use if needed, or send raw. 
               // Actually, send 0..1 because canvas size in App might be different.
               latestOnHandMove.current(1 - focalPoint.x, focalPoint.y);
            }
          }

          if (now >= cooldown.current) {
            // A longer buffer ensures we don't 'forget' the start of a smoother/slower swipe
            const bufferLen = Math.max(12, Math.floor(25 - sensitivity * 10));
            
            // Lowered baseline threshold so single swipes are effortlessly recognized
            const threshold = 0.20 - (sensitivity * 0.10);

            const wrist = landmarks[0];
            xHistory.current.push(wrist.x);
            if (xHistory.current.length > bufferLen) xHistory.current.shift();

            if (xHistory.current.length > 2) {
              // Compare the newest position to the oldest in the buffer
              const deltaX = xHistory.current[xHistory.current.length - 1] - xHistory.current[0];
              const artificialOffset = deltaX * 300; 
              
              if (Math.abs(artificialOffset) > 15) {
                if (Math.abs(artificialOffset - lastOffsetTracked.current) > 3) {
                  latestOnActivateIndicator.current(artificialOffset);
                  lastOffsetTracked.current = artificialOffset;
                }
              } else if (lastOffsetTracked.current !== 0) {
                latestOnActivateIndicator.current(0);
                lastOffsetTracked.current = 0;
              }

              if (deltaX > threshold) {
                latestOnSwipeRight.current();
                xHistory.current = [];
                lastOffsetTracked.current = 0;
                cooldown.current = now + 600; // Decreased cooldown for better responsiveness
              } else if (deltaX < -threshold) {
                latestOnSwipeLeft.current();
                xHistory.current = [];
                lastOffsetTracked.current = 0;
                cooldown.current = now + 600;
              }
            }
          }
        } else {
          // If hand is lost for 1-2 frames we should NOT clear history! MediaPipe drops frames.
          // Clean history only if lost for more than 400ms
          if (now - lastDetectedTime.current > 400 && now >= cooldown.current) {
             xHistory.current = [];
             if (lastOffsetTracked.current !== 0) {
               lastOffsetTracked.current = 0;
               latestOnActivateIndicator.current(0);
             }
          }
        }
      }

      // Update trail age and cull old ones
      if (trailPoints.current.length > 0) {
        for (let i = 0; i < trailPoints.current.length; i++) {
          trailPoints.current[i].age++;
        }
        // Remove points older than ~15 frames
        trailPoints.current = trailPoints.current.filter(p => p.age < 12);
        
        if (ctx && canvas) {
          drawTrail(ctx, canvas.width, canvas.height);
        }
      } else if (ctx && canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      requestRef.current = requestAnimationFrame(predictWebcam);
    };

    initCamera();

    return () => {
      isComponentMounted = false;
      window.removeEventListener('resize', resizeCanvas);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (stream) stream.getTracks().forEach(track => track.stop());
      if (handLandmarker) {
        try {
          handLandmarker.close();
        } catch (e) {
          console.error(e);
        }
      }
    };
  }, []); // Remove callbacks from dependency array to prevent camera teardown on every render

  return (
    <>
      <canvas 
        ref={canvasRef} 
        className="fixed inset-0 w-screen h-screen pointer-events-none z-40"
      />
      {hasCamera && !inline && (
        <div className="fixed inset-0 m-auto w-[70vmin] h-[50vmin] md:w-[60vmin] md:h-[40vmin] border-2 border-dashed border-[#dbfa20]/20 rounded-3xl pointer-events-none z-30 flex flex-col items-center justify-center transition-opacity duration-1000">
          <span className="text-[#dbfa20]/30 text-xs font-mono font-medium tracking-widest mb-1">
            [ 最佳识别区 / ACTIVE AREA ]
          </span>
          <span className="text-[#dbfa20]/20 text-[10px] font-mono tracking-widest">
            在此区域内挥动
          </span>
        </div>
      )}
      
      {inline ? (
        <div className={className || "relative w-[180px] h-[120px] rounded-2xl overflow-hidden shadow-inner border border-white/20 bg-stone-900/50 flex shrink-0"}>
          <video 
            ref={videoRef} 
            className="w-full h-full object-cover scale-x-[-1] opacity-70" 
            playsInline 
            muted 
          />
          <div className="absolute inset-0 border-[3px] border-solid border-[#dbfa20]/10 rounded-[inherit] pointer-events-none mix-blend-overlay"></div>
          {!hasCamera && (
             <div className="absolute inset-0 flex items-center justify-center bg-stone-900 rounded-[inherit]">
                <span className="text-[10px] font-mono text-stone-500 animate-pulse">{errorMsg || "初始化视觉..."}</span>
             </div>
          )}
        </div>
      ) : (
        <div className="fixed bottom-4 right-4 z-50 select-none">
          <video ref={videoRef} className="hidden" playsInline muted />
          <div className={`p-2 px-3 rounded-xl text-xs font-mono font-bold whitespace-nowrap bg-stone-900/80 text-white backdrop-blur-md border border-white/10 ${hasCamera ? "opacity-25 hover:opacity-100 transition-opacity" : "opacity-100"}`}>
            {hasCamera ? (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#dbfa20] animate-pulse" /> 
                空间手势识别开启 (隔空轻扫进卷)
              </span>
            ) : errorMsg ? (
              <span className="text-red-400 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> 
                {errorMsg}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-stone-500 animate-pulse" /> 
                加载视觉手势模型...
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
};

