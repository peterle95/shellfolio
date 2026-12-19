"use client";

import { motion, useSpring } from "motion/react";
import { FC, JSX, useEffect, useRef, useState } from "react";

interface Position {
  x: number;
  y: number;
}

export interface SmoothCursorProps {
  cursor?: JSX.Element;
  springConfig?: {
    damping: number;
    stiffness: number;
    mass: number;
    restDelta: number;
  };
}

const DefaultCursorSVG: FC = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={25}
      height={27}
      viewBox="0 0 50 54"
      fill="none"
    >
      <g filter="url(#filter0_d_91_7928)">
        <path
          d="M42.6817 41.1495L27.5103 6.79925C26.7269 5.02557 24.2082 5.02558 23.3927 6.79925L7.59814 41.1495C6.75833 42.9759 8.52712 44.8902 10.4125 44.1954L24.3757 39.0496C24.8829 38.8627 25.4385 38.8627 25.9422 39.0496L39.8121 44.1954C41.6849 44.8902 43.4884 42.9759 42.6817 41.1495Z"
          fill="black"
        />
        <path
          d="M43.7146 40.6933L28.5431 6.34306C27.3556 3.65428 23.5772 3.69516 22.3668 6.32755L6.57226 40.6778C5.3134 43.4156 7.97238 46.298 10.803 45.2549L24.7662 40.109C25.0221 40.0147 25.2999 40.0156 25.5494 40.1082L39.4193 45.254C42.2261 46.2953 44.9254 43.4347 43.7146 40.6933Z"
          stroke="white"
          strokeWidth={2.25825}
        />
      </g>
      {/* Invisible marker at the arrow tip (SVG apex ~x25.5, y~3.5 with stroke).
          ClickSpark reads its rendered rect so bursts land on the visible tip,
          rotation/scale/spring-lag included. */}
      <circle
        data-smooth-cursor-tip=""
        cx={25.46}
        cy={3.5}
        r={1}
        fill="transparent"
        aria-hidden="true"
      />
      <defs>
        <filter
          id="filter0_d_91_7928"
          x={0.602397}
          y={0.952444}
          width={49.0584}
          height={52.428}
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity={0} result="BackgroundImageFix" />
          <feColorMatrix
            in="SourceAlpha"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
            result="hardAlpha"
          />
          <feOffset dy={2.25825} />
          <feGaussianBlur stdDeviation={2.25825} />
          <feComposite in2="hardAlpha" operator="out" />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.08 0"
          />
          <feBlend
            mode="normal"
            in2="BackgroundImageFix"
            result="effect1_dropShadow_91_7928"
          />
          <feBlend
            mode="normal"
            in="SourceGraphic"
            in2="effect1_dropShadow_91_7928"
            result="shape"
          />
        </filter>
      </defs>
    </svg>
  );
};

export function SmoothCursor({
  cursor = <DefaultCursorSVG />,
  springConfig = {
    damping: 45,
    stiffness: 400,
    mass: 1,
    restDelta: 0.001,
  },
}: SmoothCursorProps) {
  const [, setIsMoving] = useState(false);
  const [hasMoved, setHasMoved] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const lastMousePos = useRef<Position>({ x: 0, y: 0 });
  const velocity = useRef<Position>({ x: 0, y: 0 });
  const lastUpdateTime = useRef(0);
  const previousAngle = useRef(0);
  const accumulatedRotation = useRef(0);

  const cursorX = useSpring(0, springConfig);
  const cursorY = useSpring(0, springConfig);
  const rotation = useSpring(0, {
    ...springConfig,
    damping: 60,
    stiffness: 300,
  });
  const scale = useSpring(1, {
    ...springConfig,
    stiffness: 500,
    damping: 35,
  });

  useEffect(() => {
    lastUpdateTime.current = Date.now();

    const updateVelocity = (currentPos: Position) => {
      const currentTime = Date.now();
      const deltaTime = currentTime - lastUpdateTime.current;

      if (deltaTime > 0) {
        velocity.current = {
          x: (currentPos.x - lastMousePos.current.x) / deltaTime,
          y: (currentPos.y - lastMousePos.current.y) / deltaTime,
        };
      }

      lastUpdateTime.current = currentTime;
      lastMousePos.current = currentPos;
    };

    const smoothMouseMove = (e: MouseEvent) => {
      const currentPos = { x: e.clientX, y: e.clientY };
      updateVelocity(currentPos);

      const speed = Math.sqrt(
        Math.pow(velocity.current.x, 2) + Math.pow(velocity.current.y, 2),
      );

      cursorX.set(currentPos.x);
      cursorY.set(currentPos.y);
      setHasMoved(true);

      // Keep the native cursor alone where it carries meaning: grab/grabbing
      // drag handles (e.g. the badge canvas, marked via data-native-cursor)
      // and text entry. Everywhere else the smooth cursor is the only one
      // (the stylesheet suppresses native pointer cursors on buttons/links).
      // Zones marked data-keep-smooth-cursor (the terminal prompt line) are
      // the exception: the smooth cursor stays over their text input, whose
      // native cursor the stylesheet suppresses instead.
      const target = e.target instanceof Element ? e.target : null;
      const cursorType = target ? window.getComputedStyle(target).cursor : "";
      const inNativeZone =
        target?.closest("[data-keep-smooth-cursor]") == null &&
        (cursorType === "grab" ||
          cursorType === "grabbing" ||
          cursorType === "text" ||
          target?.closest("[data-native-cursor]") != null);
      setIsVisible(!inNativeZone);

      if (speed > 0.1) {
        const currentAngle =
          Math.atan2(velocity.current.y, velocity.current.x) * (180 / Math.PI) +
          90;

        let angleDiff = currentAngle - previousAngle.current;
        if (angleDiff > 180) angleDiff -= 360;
        if (angleDiff < -180) angleDiff += 360;
        accumulatedRotation.current += angleDiff;
        rotation.set(accumulatedRotation.current);
        previousAngle.current = currentAngle;

        scale.set(0.95);
        setIsMoving(true);

        const timeout = setTimeout(() => {
          scale.set(1);
          setIsMoving(false);
        }, 150);

        return () => clearTimeout(timeout);
      }
    };

    let rafId: number;
    const throttledMouseMove = (e: MouseEvent) => {
      if (rafId) return;

      rafId = requestAnimationFrame(() => {
        smoothMouseMove(e);
        rafId = 0;
      });
    };

    const hideOnLeave = () => setIsVisible(false);
    const hideOnMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget) hideOnLeave();
    };

    if (!window.matchMedia("(pointer: fine)").matches) return;

    document.documentElement.dataset.smoothCursor = "active";
    document.body.style.cursor = "none";
    window.addEventListener("mousemove", throttledMouseMove);
    document.documentElement.addEventListener("mouseleave", hideOnLeave);
    document.addEventListener("mouseout", hideOnMouseOut);

    return () => {
      window.removeEventListener("mousemove", throttledMouseMove);
      document.documentElement.removeEventListener("mouseleave", hideOnLeave);
      document.removeEventListener("mouseout", hideOnMouseOut);
      delete document.documentElement.dataset.smoothCursor;
      document.body.style.cursor = "auto";
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [cursorX, cursorY, rotation, scale]);

  if (!hasMoved) return null;

  return (
    <motion.div
      aria-hidden="true"
      data-smooth-cursor-visible={isVisible ? "true" : "false"}
      style={{
        position: "fixed",
        left: cursorX,
        top: cursorY,
        // Anchor the arrow's tip (marker at viewBox x25.46/50, y3.5/54) on
        // the mouse point — the browser's click hotspot — instead of its
        // center, and pivot rotation/scale there so the tip stays put at
        // any angle. Centering put the hotspot ~12px inside the arrow body,
        // so clicks landed below where the tip aimed.
        originX: 0.5092,
        originY: 0.0648,
        translateX: "-50.92%",
        translateY: "-6.48%",
        rotate: rotation,
        scale: scale,
        zIndex: 100,
        pointerEvents: "none",
        willChange: "transform",
      }}
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: isVisible ? 1 : 0 }}
      transition={{
        type: "spring",
        stiffness: 400,
        damping: 30,
      }}
    >
      {cursor}
    </motion.div>
  );
}
