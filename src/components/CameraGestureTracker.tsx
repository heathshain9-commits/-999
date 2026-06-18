import React, { useEffect, useRef, useState } from 'react';
import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

interface CameraGestureTrackerProps {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onActivateIndicator: (offset: number) => void;
  onHandMove?: (x: number, y: number) => void;
  onOrganTrigger?: (movementNum: number) => void; // Core B-Mode Chapter Switch Callback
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

interface OrganZone {
  id: number;
  name: string;
  pinyin: string;
  element: string;
  tone: string;
  u: number;      // relative horizontal offset from torso center (-: right, +: left side in raw video frame)
  v: number;      // relative vertical offset from torso center (-: up, +: down)
  r: number;      // click / collision radius scale (multiplied by torsoWidth)
  color: string;  // theme color representing traditional five elements
  bg: string;     // translucent highlight color
}

// Map five organ zones based on TCM (Traditional Chinese Medicine) and raw Mirror video perspective
const ORGAN_ZONES: OrganZone[] = [
  { id: 1, name: "脾脏", pinyin: "PI / GONG", element: "土", tone: "宫", u: 0.20, v: 0.28, r: 0.15, color: "#dbfa20", bg: "rgba(219, 250, 32, 0.2)" },
  // Double Ribs / Left & Right Chest Side mappings for Lungs
  { id: 2, name: "肺脏", pinyin: "FEI / SHANG", element: "金", tone: "商", u: 0.36, v: -0.05, r: 0.14, color: "#f5f5f4", bg: "rgba(245, 245, 244, 0.18)" },
  { id: 3, name: "肝脏", pinyin: "GAN / JIAO", element: "木", tone: "角", u: -0.20, v: 0.28, r: 0.15, color: "#10b981", bg: "rgba(16, 185, 129, 0.2)" },
  { id: 4, name: "心脏", pinyin: "XIN / ZHI", element: "火", tone: "徵", u: 0.16, v: -0.22, r: 0.13, color: "#ef4444", bg: "rgba(239, 68, 68, 0.2)" },
  { id: 5, name: "肾脏", pinyin: "SHEN / YU", element: "水", tone: "羽", u: -0.16, v: 0.58, r: 0.15, color: "#06b6d4", bg: "rgba(6, 182, 212, 0.2)" },
];

export const CameraGestureTracker: React.FC<CameraGestureTrackerProps> = ({ 
  onSwipeLeft, 
  onSwipeRight,
  onActivateIndicator,
  onHandMove,
  onOrganTrigger,
  sensitivity: _sensitivity = 0.5,
  inline = false,
  className,
  isActive = true
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const localCanvasRef = useRef<HTMLCanvasElement>(null);
  
  // Tracking states
  const xHistory = useRef<number[]>([]);
  const trailPoints = useRef<TrailPoint[]>([]);
  const cooldown = useRef<number>(0);
  const requestRef = useRef<number>(0);
  const lastDetectedTime = useRef<number>(0);
  const lastOffsetTracked = useRef<number>(0);

  // Focus organ collision ref trackers (For high precision anti-shaking countdown of 1.2s)
  const activeOrganRef = useRef<number | null>(null);
  const activeOrganStartTimeRef = useRef<number>(0);
  const activeProgressRef = useRef<number>(0);

  const [hasCamera, setHasCamera] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const latestOnSwipeLeft = useRef(onSwipeLeft);
  const latestOnSwipeRight = useRef(onSwipeRight);
  const latestOnActivateIndicator = useRef(onActivateIndicator);
  const latestOnHandMove = useRef(onHandMove);
  const latestOnOrganTrigger = useRef(onOrganTrigger);

  useEffect(() => {
    latestOnSwipeLeft.current = onSwipeLeft;
    latestOnSwipeRight.current = onSwipeRight;
    latestOnActivateIndicator.current = onActivateIndicator;
    latestOnHandMove.current = onHandMove;
    latestOnOrganTrigger.current = onOrganTrigger;
  }, [onSwipeLeft, onSwipeRight, onActivateIndicator, onHandMove, onOrganTrigger]);

  useEffect(() => {
    // Set up fullscreen canvas size
    const resizeCanvas = () => {
      if (canvasRef.current) {
        canvasRef.current.width = window.innerWidth;
        canvasRef.current.height = window.innerHeight;
      }
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    let poseLandmarker: PoseLandmarker | null = null;
    let isComponentMounted = true;
    let stream: MediaStream | null = null;
    let lastVideoTime = -1;

    const initCamera = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );
        // Use pose_landmarker_lite for fast download and exceptional tracking response
        poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`,
            delegate: "GPU"
          },
          runningMode: "VIDEO"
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
      gradient.addColorStop(1, "rgba(219, 250, 32, 0.4)"); 

      ctx.strokeStyle = gradient;
      ctx.lineWidth = 18;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(219, 250, 32, 0.6)";
      ctx.shadowBlur = 15;
      
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    const predictWebcam = () => {
      if (!isComponentMounted || !videoRef.current || !poseLandmarker) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      const localCanvas = localCanvasRef.current;
      const localCtx = localCanvas?.getContext('2d');

      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        
        const now = Date.now();
        const results = poseLandmarker.detectForVideo(video, performance.now());
        
        let landmarks: any = null;
        if (results.landmarks && results.landmarks.length > 0) {
          landmarks = results.landmarks[0];
          lastDetectedTime.current = now;
        }

        // Clean local canvas representing torso overlays inside the rectangular camera box
        if (localCanvas && localCtx) {
          localCtx.clearRect(0, 0, localCanvas.width, localCanvas.height);
          
          // Use real dimensions from canvas
          const w = localCanvas.width;
          const h = localCanvas.height;

          // 1. Establish Torso Center boundaries
          let torsoCenterX = 0.5;
          let torsoCenterY = 0.50;
          let torsoWidth = 0.34;
          let torsoHeight = 0.45;
          let trackerFound = false;

          if (landmarks && landmarks.length > 24) {
            const LS = landmarks[11]; // Left Shoulder
            const RS = landmarks[12]; // Right Shoulder
            const LH = landmarks[23]; // Left Hip
            const RH = landmarks[24]; // Right Hip

            if (LS && RS) {
              const localLH = LH || { x: LS.x, y: LS.y + 0.45 };
              const localRH = RH || { x: RS.x, y: RS.y + 0.45 };

              const midS_X = (LS.x + RS.x) / 2;
              const midS_Y = (LS.y + RS.y) / 2;
              const midH_X = (localLH.x + localRH.x) / 2;
              const midH_Y = (localLH.y + localRH.y) / 2;

              torsoCenterX = (midS_X + midH_X) / 2;
              torsoCenterY = (midS_Y + midH_Y) / 2;
              torsoWidth = Math.max(0.12, Math.abs(LS.x - RS.x));
              torsoHeight = Math.max(0.16, Math.abs(midS_Y - midH_Y));
              trackerFound = true;
            }
          }

          // 2. Draw Skeletal reference outline mapping
          if (trackerFound && landmarks) {
            localCtx.strokeStyle = "rgba(219, 250, 32, 0.12)";
            localCtx.lineWidth = 1.5;
            localCtx.setLineDash([3, 4]);

            // Draw shoulder line
            localCtx.beginPath();
            localCtx.moveTo(landmarks[12].x * w, landmarks[12].y * h);
            localCtx.lineTo(landmarks[11].x * w, landmarks[11].y * h);
            localCtx.stroke();

            // Draw hips line if available
            if (landmarks[23] && landmarks[24]) {
              localCtx.beginPath();
              localCtx.moveTo(landmarks[24].x * w, landmarks[24].y * h);
              localCtx.lineTo(landmarks[23].x * w, landmarks[23].y * h);
              localCtx.stroke();
            }

            // Draw Spine
            const topSpineX = ((landmarks[11].x + landmarks[12].x) / 2) * w;
            const topSpineY = ((landmarks[11].y + landmarks[12].y) / 2) * h;
            const bottomSpineX = (( (landmarks[23] ? landmarks[23].x : landmarks[11].x) + (landmarks[24] ? landmarks[24].x : landmarks[12].x) ) / 2) * w;
            const bottomSpineY = (( (landmarks[23] ? landmarks[23].y : landmarks[11].y + 0.45) + (landmarks[24] ? landmarks[24].y : landmarks[12].y + 0.45) ) / 2) * h;
            
            localCtx.beginPath();
            localCtx.moveTo(topSpineX, topSpineY);
            localCtx.lineTo(bottomSpineX, bottomSpineY);
            localCtx.stroke();

            localCtx.setLineDash([]);
          } else {
            // Draw standard guide box
            localCtx.strokeStyle = "rgba(255, 255, 255, 0.08)";
            localCtx.lineWidth = 1;
            localCtx.setLineDash([4, 6]);
            localCtx.strokeRect((torsoCenterX - torsoWidth/2)*w, (torsoCenterY - torsoHeight/2)*h, torsoWidth*w, torsoHeight*h);
            localCtx.setLineDash([]);
          }

          // 3. Extract Hand/Wrist Landmarks trigger coordinates
          const leftWrist = landmarks?.[15];
          const rightWrist = landmarks?.[16];
          const leftIndex = landmarks?.[19];
          const rightIndex = landmarks?.[20];

          // Array of detected hand tips
          const handPoints: { x: number; y: number }[] = [];
          if (leftWrist && (leftWrist.visibility === undefined || leftWrist.visibility > 0.55)) handPoints.push({ x: leftWrist.x, y: leftWrist.y });
          if (rightWrist && (rightWrist.visibility === undefined || rightWrist.visibility > 0.55)) handPoints.push({ x: rightWrist.x, y: rightWrist.y });
          if (leftIndex && (leftIndex.visibility === undefined || leftIndex.visibility > 0.55)) handPoints.push({ x: leftIndex.x, y: leftIndex.y });
          if (rightIndex && (rightIndex.visibility === undefined || rightIndex.visibility > 0.55)) handPoints.push({ x: rightIndex.x, y: rightIndex.y });

          // Collision checking and tracking active state variable
          let collidingOrganId: number | null = null;

          // 4. Highlight & draw organ areas
          ORGAN_ZONES.forEach((organ) => {
            const cx = (torsoCenterX + organ.u * torsoWidth) * w;
            const cy = (torsoCenterY + organ.v * torsoHeight) * h;
            const r = organ.r * torsoWidth * w;

            // Collision check: whether any hand coordinates are in radius R
            let isColliding = false;
            handPoints.forEach((hp) => {
              const hpx = hp.x * w;
              const hpy = hp.y * h;
              const dist = Math.sqrt((hpx - cx) ** 2 + (hpy - cy) ** 2);
              if (dist < r) {
                isColliding = true;
              }
            });

            if (isColliding) {
              collidingOrganId = organ.id;
            }

            // Draw translucent aura
            localCtx.fillStyle = organ.bg;
            localCtx.beginPath();
            localCtx.arc(cx, cy, r, 0, 2 * Math.PI);
            localCtx.fill();

            // Draw glowing outline
            localCtx.strokeStyle = organ.color;
            localCtx.lineWidth = isColliding ? (2.5) : (1);
            localCtx.beginPath();
            localCtx.arc(cx, cy, r, 0, 2 * Math.PI);
            localCtx.stroke();

            // Render text label
            localCtx.fillStyle = organ.color;
            localCtx.font = "bold 9px 'Noto Serif SC', serif";
            localCtx.fillText(`${organ.name}·${organ.tone}`, cx - 14, cy + 3);
          });

          // 5. High precision 1.2s Hold tracker
          if (collidingOrganId !== null && isActive) {
            const organId = collidingOrganId;
            if (activeOrganRef.current === organId) {
              const elapsed = now - activeOrganStartTimeRef.current;
              const progress = Math.min(1.0, elapsed / 1200);
              activeProgressRef.current = progress;

              // Draw circular countdown fill ring on active organ
              const organ = ORGAN_ZONES.find((o) => o.id === organId);
              if (organ) {
                const cx = (torsoCenterX + organ.u * torsoWidth) * w;
                const cy = (torsoCenterY + organ.v * torsoHeight) * h;
                const r = organ.r * torsoWidth * w;

                localCtx.strokeStyle = "#fff";
                localCtx.lineWidth = 3;
                localCtx.beginPath();
                localCtx.arc(cx, cy, r + 3, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * progress);
                localCtx.stroke();

                // Dynamic progress bubble
                localCtx.fillStyle = "#fff";
                localCtx.font = "bold 8px monospace";
                localCtx.fillText(
                  `${Math.round(progress * 100)}%`,
                  cx - 10,
                  cy + r + 13
                );
              }

              if (progress >= 1.0) {
                // Instantly trigger movement smooth transition!
                if (latestOnOrganTrigger.current) {
                  latestOnOrganTrigger.current(organId);
                  // Flash visual circle
                  if (localCtx && organ) {
                    localCtx.fillStyle = "rgba(255, 255, 255, 0.7)";
                    localCtx.beginPath();
                    const cx = (torsoCenterX + organ.u * torsoWidth) * w;
                    const cy = (torsoCenterY + organ.v * torsoHeight) * h;
                    const r = organ.r * torsoWidth * w;
                    localCtx.arc(cx, cy, r + 10, 0, 2 * Math.PI);
                    localCtx.fill();
                  }
                }
                // Cooldown timer reset to prevent rapid repeating
                activeOrganStartTimeRef.current = now + 1500;
              }
            } else if (now > activeOrganStartTimeRef.current) {
              // Initiate new target trigger countdown
              activeOrganRef.current = organId;
              activeOrganStartTimeRef.current = now;
              activeProgressRef.current = 0;
            }
          } else {
            activeOrganRef.current = null;
            activeProgressRef.current = 0;
          }

          // 6. Draw hand tracking trail sparks or current pointer dots
          if (landmarks) {
            handPoints.forEach((hp) => {
              const hpx = hp.x * w;
              const hpy = hp.y * h;
              
              const pulseRad = 3.5 + Math.sin(now / 100) * 1.5;
              localCtx.fillStyle = "#dbfa20";
              localCtx.beginPath();
              localCtx.arc(hpx, hpy, pulseRad, 0, 2 * Math.PI);
              localCtx.fill();

              localCtx.strokeStyle = "white";
              localCtx.lineWidth = 1;
              localCtx.beginPath();
              localCtx.arc(hpx, hpy, pulseRad + 2, 0, 2 * Math.PI);
              localCtx.stroke();
            });
          }
        }

        // 7. Fullscreen trail calculation
        if (landmarks && landmarks.length > 16 && canvas && ctx) {
          const rawWrist = landmarks[15] || landmarks[16];
          const mainWrist = (rawWrist && (rawWrist.visibility === undefined || rawWrist.visibility > 0.55)) ? rawWrist : null;
          if (mainWrist) {
            const screenX = (1 - mainWrist.x) * canvas.width;
            const screenY = mainWrist.y * canvas.height;
            trailPoints.current.push({ x: screenX, y: screenY, age: 0 });

            if (latestOnHandMove.current && isActive) {
              latestOnHandMove.current(1 - mainWrist.x, mainWrist.y);
            }

            // Swipe processing removed to avoid misfire and accidental automatic transitions.
          }
        } else {
          if (now - lastDetectedTime.current > 400 && now >= cooldown.current) {
            xHistory.current = [];
            if (lastOffsetTracked.current !== 0) {
              lastOffsetTracked.current = 0;
              latestOnActivateIndicator.current(0);
            }
          }
        }
      }

      // Render outer workspace trail
      if (trailPoints.current.length > 0) {
        for (let i = 0; i < trailPoints.current.length; i++) {
          trailPoints.current[i].age++;
        }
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
      if (poseLandmarker) {
        try {
          poseLandmarker.close();
        } catch (e) {
          console.error(e);
        }
      }
    };
  }, []);

  return (
    <>
      {/* Full screen layout gesture trail canvas overlay */}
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
            请站在摄像头前，使躯干位于框内
          </span>
        </div>
      )}
      
      {inline ? (
        <div className={className || "relative w-[180px] h-[120px] rounded-2xl overflow-hidden shadow-inner border border-white/20 bg-stone-900/50 flex shrink-0"}>
          <video 
            ref={videoRef} 
            className="w-full h-full object-cover scale-x-[-1] opacity-75" 
            playsInline 
            muted 
          />
          {/* Overlay grid and Organ mappings on top of our video context */}
          <canvas 
            ref={localCanvasRef} 
            width={320}
            height={240}
            className="absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none z-10" 
          />
          <div className="absolute inset-0 border-[3px] border-solid border-[#dbfa20]/10 rounded-[inherit] pointer-events-none mix-blend-overlay"></div>
          {!hasCamera && (
             <div className="absolute inset-0 flex items-center justify-center bg-stone-900 rounded-[inherit] z-20">
                <span className="text-[10px] font-mono text-stone-500 animate-pulse">{errorMsg || "初始化视觉人体谱..."}</span>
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
                肢体视觉投影开启 (1.2秒隔空五气控乐)
              </span>
            ) : errorMsg ? (
              <span className="text-red-400 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> 
                {errorMsg}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-stone-500 animate-pulse" /> 
                启动人体经络识别引擎...
              </span>
            )}
          </div>
        </div>
      )}
    </>
  );
};
