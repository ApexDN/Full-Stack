import React, { useEffect, useRef, useState } from "react";
import {
  Circle,
  Group,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer,
} from "react-konva";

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
  onObjectUpdate,
}) {
  const containerRef = useRef(null);
  const selectedGroupRef = useRef(null);
  const transformerRef = useRef(null);

  const [containerSize, setContainerSize] = useState({
    width: 800,
    height: 510,
  });

  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver(([entry]) => {
      setContainerSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });

    observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, []);

  const scale = Math.min(
    containerSize.width / BASE_WIDTH,
    containerSize.height / BASE_HEIGHT,
  );

  useEffect(() => {
    const transformer = transformerRef.current;
    const selectedGroup = selectedGroupRef.current;

    if (!transformer) return;

    if (selectedGroup && selectedObjectId) {
      transformer.nodes([selectedGroup]);
    } else {
      transformer.nodes([]);
    }

    transformer.getLayer()?.batchDraw();
  }, [selectedObjectId, objects]);

  const handleStageClick = (event) => {
    if (event.target !== event.target.getStage()) return;

    if (placementItem) {
      const pointer = event.target.getStage().getPointerPosition();

      if (!pointer) return;

      const logicalX = pointer.x / scale;
      const logicalY = pointer.y / scale;

      onCanvasPlace({
        x: logicalX - placementItem.width / 2,
        y: logicalY - placementItem.height / 2,
      });

      return;
    }

    onCanvasDeselect();
  };

  const handleDragEnd = (event, object) => {
    const node = event.target;

    const x = Math.max(0, Math.min(node.x(), BASE_WIDTH - object.width));

    const y = Math.max(0, Math.min(node.y(), BASE_HEIGHT - object.height));

    node.position({ x, y });

    onObjectUpdate(object.id, { x, y });
  };

  const handleTransformEnd = (object) => {
    const node = selectedGroupRef.current;

    if (!node) return;

    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    const width = Math.max(20, Math.min(object.width * scaleX, BASE_WIDTH));

    const height = Math.max(20, Math.min(object.height * scaleY, BASE_HEIGHT));

    const x = Math.max(0, Math.min(node.x(), BASE_WIDTH - width));

    const y = Math.max(0, Math.min(node.y(), BASE_HEIGHT - height));

    const rotation = node.rotation();

    node.scaleX(1);
    node.scaleY(1);
    node.position({ x, y });

    onObjectUpdate(object.id, {
      x,
      y,
      width,
      height,
      rotation,
    });
  };

  const renderObject = (object) => {
    const isSelected = object.id === selectedObjectId;

    const commonShapeProps = {
      fill: object.color,
      stroke: isSelected ? "#c5fe32" : "#e8dfee",
      strokeWidth: isSelected ? 4 : 2,
    };

    const renderLabel = (label, fontSize = 16) => (
      <Text
        text={label}
        width={object.width}
        height={object.height}
        align="center"
        verticalAlign="middle"
        fontSize={fontSize}
        fill="#ffffff"
        listening={false}
      />
    );

    return (
      <Group
        key={object.id}
        ref={isSelected ? selectedGroupRef : null}
        x={object.x}
        y={object.y}
        width={object.width}
        height={object.height}
        rotation={object.rotation || 0}
        draggable={!placementItem}
        onClick={(event) => {
          event.cancelBubble = true;
          onObjectSelect(object.id);
        }}
        onTap={(event) => {
          event.cancelBubble = true;
          onObjectSelect(object.id);
        }}
        onDragEnd={(event) => handleDragEnd(event, object)}
        onTransformEnd={() => handleTransformEnd(object)}
      >
        {object.type === "round-table" && (
          <>
            <Circle
              x={object.width / 2}
              y={object.height / 2}
              radius={Math.min(object.width, object.height) / 2}
              {...commonShapeProps}
            />
            {renderLabel("Table")}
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
            {renderLabel("Table")}
          </>
        )}

        {object.type === "banquet-chair" && (
          <>
            <Circle
              x={object.width / 2}
              y={object.height / 2}
              radius={Math.min(object.width, object.height) / 2}
              {...commonShapeProps}
            />
            {renderLabel("C", 14)}
          </>
        )}

        {object.type === "main-stage" && (
          <>
            <Rect
              width={object.width}
              height={object.height}
              {...commonShapeProps}
            />
            {renderLabel("MAIN STAGE")}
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
            {renderLabel("SOUND")}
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
            {renderLabel("BUFFET")}
          </>
        )}

        {object.type === "entry-gate" && (
          <>
            <Rect
              width={object.width}
              height={object.height}
              {...commonShapeProps}
            />
            {renderLabel("ENTRY")}
          </>
        )}
      </Group>
    );
  };

  return (
    <div
      ref={containerRef}
      className="fp-canvas-viewport"
      style={{
        cursor: placementItem ? "crosshair" : "default",
      }}
    >
      <Stage
        width={BASE_WIDTH * scale}
        height={BASE_HEIGHT * scale}
        scaleX={scale}
        scaleY={scale}
        onClick={handleStageClick}
        onTap={handleStageClick}
      >
        <Layer listening={false}>
          <Rect width={BASE_WIDTH} height={BASE_HEIGHT} fill="#100d16" />

          {Array.from({ length: BASE_WIDTH / GRID_SIZE + 1 }, (_, index) => (
            <Line
              key={`vertical-${index}`}
              points={[index * GRID_SIZE, 0, index * GRID_SIZE, BASE_HEIGHT]}
              stroke="#38313f"
              strokeWidth={1}
            />
          ))}

          {Array.from({ length: BASE_HEIGHT / GRID_SIZE + 1 }, (_, index) => (
            <Line
              key={`horizontal-${index}`}
              points={[0, index * GRID_SIZE, BASE_WIDTH, index * GRID_SIZE]}
              stroke="#38313f"
              strokeWidth={1}
            />
          ))}
        </Layer>

        <Layer>
          {objects.map(renderObject)}

          <Transformer
            ref={transformerRef}
            rotateEnabled
            resizeEnabled
            keepRatio={false}
            flipEnabled={false}
            enabledAnchors={[
              "top-left",
              "top-center",
              "top-right",
              "middle-left",
              "middle-right",
              "bottom-left",
              "bottom-center",
              "bottom-right",
            ]}
            borderStroke="#c5fe32"
            anchorStroke="#c5fe32"
            anchorFill="#1e1a24"
            anchorSize={9}
            rotateAnchorOffset={35}
            boundBoxFunc={(oldBox, newBox) => {
              if (newBox.width < 20 || newBox.height < 20) {
                return oldBox;
              }

              return newBox;
            }}
          />
        </Layer>
      </Stage>
    </div>
  );
}

export default FloorPlanCanvas;
