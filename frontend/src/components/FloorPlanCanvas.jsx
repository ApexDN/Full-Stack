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
  baseObjects = [],
  selectedObjectId,
  placementItem,
  onObjectSelect,
  onCanvasPlace,
  onCanvasDeselect,
  onObjectUpdate,
  canvasWidth = BASE_WIDTH,
  canvasHeight = BASE_HEIGHT,
  zoom = 1,
  showGrid = true,
  panMode = false,
}) {
  const containerRef = useRef(null);
  const selectedGroupRef = useRef(null);
  const transformerRef = useRef(null);
  const panDragRef = useRef(null);
  const [panning, setPanning] = useState(false);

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

  const width = canvasWidth || BASE_WIDTH;
  const height = canvasHeight || BASE_HEIGHT;
  const scale =
    Math.min(containerSize.width / width, containerSize.height / height) * zoom;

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

  const handlePanStart = (event) => {
    if (!panMode || event.button !== 0 || !containerRef.current) return;
    panDragRef.current = {
      x: event.clientX,
      y: event.clientY,
      scrollLeft: containerRef.current.scrollLeft,
      scrollTop: containerRef.current.scrollTop,
    };
    setPanning(true);
  };

  const handlePanMove = (event) => {
    const drag = panDragRef.current;
    if (!drag || !containerRef.current) return;
    containerRef.current.scrollLeft = drag.scrollLeft - (event.clientX - drag.x);
    containerRef.current.scrollTop = drag.scrollTop - (event.clientY - drag.y);
  };

  const handlePanEnd = () => {
    panDragRef.current = null;
    setPanning(false);
  };

  const handleStageClick = (event) => {
    if (panMode || event.target !== event.target.getStage()) return;

    if (placementItem) {
      const pointer = event.target.getStage().getPointerPosition();
      if (!pointer) return;

      onCanvasPlace({
        x: pointer.x / scale,
        y: pointer.y / scale,
      });
      return;
    }

    onCanvasDeselect();
  };

  const handleDragEnd = (event, object) => {
    const node = event.target;
    const x = Math.max(0, Math.min(node.x(), width - object.width));
    const y = Math.max(0, Math.min(node.y(), height - object.height));
    node.position({ x, y });
    onObjectUpdate(object.id, { x, y });
  };

  const handleTransformEnd = (object) => {
    const node = selectedGroupRef.current;
    if (!node) return;

    const nextWidth = Math.max(20, Math.min(object.width * node.scaleX(), width));
    const nextHeight = Math.max(20, Math.min(object.height * node.scaleY(), height));
    const x = Math.max(0, Math.min(node.x(), width - nextWidth));
    const y = Math.max(0, Math.min(node.y(), height - nextHeight));
    const rotation = node.rotation();

    node.scaleX(1);
    node.scaleY(1);
    node.position({ x, y });

    onObjectUpdate(object.id, { x, y, width: nextWidth, height: nextHeight, rotation });
  };

  const renderObject = (object, options = {}) => {
    const locked = options.locked === true;
    const isSelected = !locked && object.id === selectedObjectId;

    const commonShapeProps = {
      fill: object.color,
      stroke: locked ? "#5a5562" : isSelected ? "#c5fe32" : "#e8dfee",
      strokeWidth: locked ? 1.5 : isSelected ? 4 : 2,
      opacity: locked ? 0.55 : 1,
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
        key={`${locked ? "base" : "event"}-${object.id}`}
        ref={isSelected ? selectedGroupRef : null}
        x={object.x}
        y={object.y}
        width={object.width}
        height={object.height}
        rotation={object.rotation || 0}
        draggable={!locked && !placementItem && !panMode}
        onClick={(event) => {
          if (locked) return;
          event.cancelBubble = true;
          onObjectSelect(object.id);
        }}
        onTap={(event) => {
          if (locked) return;
          event.cancelBubble = true;
          onObjectSelect(object.id);
        }}
        onDragEnd={locked ? undefined : (event) => handleDragEnd(event, object)}
        onTransformEnd={locked ? undefined : () => handleTransformEnd(object)}
        listening={!locked}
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

  const viewportCursor = panning ? "grabbing" : panMode ? "grab" : placementItem ? "crosshair" : "default";

  return (
    <div
      ref={containerRef}
      className="fp-canvas-viewport"
      style={{ cursor: viewportCursor }}
      onMouseDown={handlePanStart}
      onMouseMove={handlePanMove}
      onMouseUp={handlePanEnd}
      onMouseLeave={handlePanEnd}
    >
      <div className="fp-stage-wrap">
        <Stage
          width={Math.max(200, width * scale)}
          height={Math.max(200, height * scale)}
          scaleX={scale}
          scaleY={scale}
          onClick={handleStageClick}
          onTap={handleStageClick}
        >
          <Layer listening={false}>
            <Rect width={width} height={height} fill="#100d16" />

            {showGrid &&
              Array.from({ length: Math.floor(width / GRID_SIZE) + 1 }, (_, index) => (
                <Line
                  key={`vertical-${index}`}
                  points={[index * GRID_SIZE, 0, index * GRID_SIZE, height]}
                  stroke="#38313f"
                  strokeWidth={1}
                />
              ))}

            {showGrid &&
              Array.from({ length: Math.floor(height / GRID_SIZE) + 1 }, (_, index) => (
                <Line
                  key={`horizontal-${index}`}
                  points={[0, index * GRID_SIZE, width, index * GRID_SIZE]}
                  stroke="#38313f"
                  strokeWidth={1}
                />
              ))}
          </Layer>

          <Layer>
            {baseObjects.map((object) => renderObject(object, { locked: true }))}
            {objects.map((object) => renderObject(object))}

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
    </div>
  );
}

export default FloorPlanCanvas;
