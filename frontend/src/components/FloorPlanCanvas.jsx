import React, { useEffect, useRef, useState } from "react";
import { Circle, Group, Layer, Line, Rect, Stage, Text } from "react-konva";

const BASE_WIDTH = 1200;
const BASE_HEIGHT = 800;
const GRID_SIZE = 40;

function FloorPlanCanvas({
  objects,
  selectedObjectId,
  placementItem,
  onObjectSelect,
  onCanvasPlace,
  onCanvasDeselect,
}) {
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

      setContainerSize({ width, height });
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
    gridLines.push({ points: [x, 0, x, BASE_HEIGHT] });
  }

  for (let y = GRID_SIZE; y < BASE_HEIGHT; y += GRID_SIZE) {
    gridLines.push({ points: [0, y, BASE_WIDTH, y] });
  }

  function handleStageClick(event) {
    const stage = event.target.getStage();

    // Object clicks are handled separately.
    if (event.target !== stage) return;

    if (placementItem) {
      const pointer = stage.getPointerPosition();

      if (!pointer) return;

      onCanvasPlace({
        x: pointer.x / scale,
        y: pointer.y / scale,
      });

      return;
    }

    onCanvasDeselect();
  }

  function renderObject(object) {
    const isSelected = object.id === selectedObjectId;

    const commonShapeProps = {
      fill: object.color,
      stroke: isSelected ? "#c5fe32" : "#d3bbff",
      strokeWidth: isSelected ? 4 : 2,
    };

    return (
      <Group
        key={object.id}
        x={object.x}
        y={object.y}
        onClick={(event) => {
          event.cancelBubble = true;
          onObjectSelect(object.id);
        }}
      >
        {object.type === "round-table" && (
          <>
            <Circle
              x={object.width / 2}
              y={object.height / 2}
              radius={object.width / 2}
              {...commonShapeProps}
            />
            <Text
              x={0}
              y={object.height / 2 - 8}
              width={object.width}
              text="Table"
              align="center"
              fontSize={14}
              fill="#ffffff"
              listening={false}
            />
          </>
        )}

        {object.type === "rectangular-table" && (
          <>
            <Rect
              width={object.width}
              height={object.height}
              cornerRadius={5}
              {...commonShapeProps}
            />
            <Text
              width={object.width}
              height={object.height}
              text="Table"
              align="center"
              verticalAlign="middle"
              fontSize={14}
              fill="#ffffff"
              listening={false}
            />
          </>
        )}

        {object.type === "banquet-chair" && (
          <>
            <Circle
              x={object.width / 2}
              y={object.height / 2}
              radius={object.width / 2}
              {...commonShapeProps}
            />
            <Text
              width={object.width}
              height={object.height}
              text="C"
              align="center"
              verticalAlign="middle"
              fontSize={16}
              fill="#ffffff"
              listening={false}
            />
          </>
        )}

        {object.type === "main-stage" && (
          <>
            <Rect
              width={object.width}
              height={object.height}
              {...commonShapeProps}
            />
            <Text
              width={object.width}
              height={object.height}
              text="MAIN STAGE"
              align="center"
              verticalAlign="middle"
              fontSize={15}
              fontStyle="bold"
              fill="#ffffff"
              listening={false}
            />
          </>
        )}

        {object.type === "sound-booth" && (
          <>
            <Rect
              width={object.width}
              height={object.height}
              cornerRadius={5}
              {...commonShapeProps}
            />
            <Text
              width={object.width}
              height={object.height}
              text="SOUND"
              align="center"
              verticalAlign="middle"
              fontSize={13}
              fill="#ffffff"
              listening={false}
            />
          </>
        )}

        {object.type === "buffet-station" && (
          <>
            <Rect
              width={object.width}
              height={object.height}
              cornerRadius={5}
              {...commonShapeProps}
            />
            <Text
              width={object.width}
              height={object.height}
              text="BUFFET"
              align="center"
              verticalAlign="middle"
              fontSize={13}
              fill="#ffffff"
              listening={false}
            />
          </>
        )}

        {object.type === "entry-gate" && (
          <>
            <Rect
              width={object.width}
              height={object.height}
              {...commonShapeProps}
            />
            <Text
              width={object.width}
              height={object.height}
              text="ENTRY"
              align="center"
              verticalAlign="middle"
              fontSize={13}
              fill="#ffffff"
              listening={false}
            />
          </>
        )}
      </Group>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fp-canvas-viewport"
      aria-label="Interactive floor plan canvas"
      style={{
        cursor: placementItem ? "crosshair" : "default",
      }}
    >
      <Stage
        width={stageWidth}
        height={stageHeight}
        scaleX={scale}
        scaleY={scale}
        onClick={handleStageClick}
      >
        <Layer listening={false}>
          <Rect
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
            />
          ))}
        </Layer>

        <Layer>{objects.map(renderObject)}</Layer>
      </Stage>
    </div>
  );
}

export default FloorPlanCanvas;
