import React, { useEffect, useRef, useState } from "react";
import { Layer, Line, Rect, Stage } from "react-konva";

const BASE_WIDTH = 1200;
const BASE_HEIGHT = 800;
const GRID_SIZE = 40;

function FloorPlanCanvas() {
  const containerRef = useRef(null);
  const [containerSize, setContainerSize] = useState({
    width: 800,
    height: 510,
  });

  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;

      setContainerSize({
        width,
        height,
      });
    });

    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  const scale = Math.min(
    containerSize.width / BASE_WIDTH,
    containerSize.height / BASE_HEIGHT,
  );

  const stageWidth = BASE_WIDTH * scale;
  const stageHeight = BASE_HEIGHT * scale;

  const gridLines = [];

  for (let x = GRID_SIZE; x < BASE_WIDTH; x += GRID_SIZE) {
    gridLines.push({
      points: [x, 0, x, BASE_HEIGHT],
    });
  }

  for (let y = GRID_SIZE; y < BASE_HEIGHT; y += GRID_SIZE) {
    gridLines.push({
      points: [0, y, BASE_WIDTH, y],
    });
  }

  return (
    <div
      ref={containerRef}
      className="fp-canvas-viewport"
      aria-label="Floor plan canvas with a hall grid"
    >
      <Stage
        width={stageWidth}
        height={stageHeight}
        scaleX={scale}
        scaleY={scale}
      >
        <Layer listening={false}>
          <Rect
            x={0}
            y={0}
            width={BASE_WIDTH}
            height={BASE_HEIGHT}
            fill="#100d16"
            stroke="#665b75"
            strokeWidth={2}
          />

          {gridLines.map((line, index) => (
            <Line
              key={index}
              points={line.points}
              stroke="#393240"
              strokeWidth={1}
              listening={false}
            />
          ))}
        </Layer>
      </Stage>
    </div>
  );
}

export default FloorPlanCanvas;
