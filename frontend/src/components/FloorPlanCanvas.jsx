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
import { PIXELS_PER_METER } from "../lib/floorPlan.js";

const GRID_SIZE = PIXELS_PER_METER;

function FloorPlanCanvas({
  objects,
  walls = [],
  wallsEditable = false,
  objectsEditable = true,
  wallMode = false,
  selectedWallId = null,
  onWallSelect,
  onWallCreate,
  onWallUpdate,
  selectedObjectId,
  placementItem,
  onObjectSelect,
  onCanvasPlace,
  onCanvasDeselect,
  onObjectUpdate,
  canvasWidth,
  canvasHeight,
  zoom = 1,
  showGrid = true,
  panMode = false,
}) {
  const containerRef = useRef(null);
  const selectedGroupRef = useRef(null);
  const transformerRef = useRef(null);
  const panDragRef = useRef(null);
  const wallStartRef = useRef(null);
  const [panning, setPanning] = useState(false);
  const [draftWall, setDraftWall] = useState(null);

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

  const width = canvasWidth;
  const height = canvasHeight;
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
    if (panMode || wallMode || event.target !== event.target.getStage()) return;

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

  const toWorldPoint = (stage) => {
    const pointer = stage?.getPointerPosition();
    return pointer ? { x: pointer.x / scale, y: pointer.y / scale } : null;
  };

  const handleWallStart = (event) => {
    const stage = event.target.getStage();
    if (!wallMode || panMode || event.target !== stage) return;
    if (event.evt.button !== undefined && event.evt.button !== 0) return;
    const point = toWorldPoint(stage);
    if (!point) return;
    wallStartRef.current = point;
    setDraftWall({ ...point, x2: point.x, y2: point.y });
  };

  const handleWallMove = (event) => {
    const start = wallStartRef.current;
    if (!start) return;
    const point = toWorldPoint(event.target.getStage());
    if (point) setDraftWall({ ...start, x2: point.x, y2: point.y });
  };

  const handleWallEnd = () => {
    const start = wallStartRef.current;
    if (!start) return;
    const end = draftWall && { x: draftWall.x2, y: draftWall.y2 };
    wallStartRef.current = null;
    setDraftWall(null);
    if (end && Math.hypot(end.x - start.x, end.y - start.y) >= 10) {
      onWallCreate?.({ ...start, x2: end.x, y2: end.y });
    }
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

  const renderWall = (wall) => {
    const selected = wall.id === selectedWallId;
    return (
      <React.Fragment key={`wall-${wall.id}`}>
        <Line
          points={[wall.x1, wall.y1, wall.x2, wall.y2]}
          stroke={selected ? '#c5fe32' : '#e8dfee'}
          strokeWidth={selected ? 12 : 9}
          lineCap="square"
          hitStrokeWidth={24}
          opacity={wallsEditable ? 1 : 0.9}
          draggable={wallsEditable && !wallMode && !panMode}
          onClick={(event) => {
            event.cancelBubble = true;
            onWallSelect?.(wall.id);
          }}
          onTap={(event) => {
            event.cancelBubble = true;
            onWallSelect?.(wall.id);
          }}
          onDragEnd={(event) => {
            const dx = event.target.x();
            const dy = event.target.y();
            event.target.position({ x: 0, y: 0 });
            onWallUpdate?.(wall.id, {
              x1: wall.x1 + dx,
              y1: wall.y1 + dy,
              x2: wall.x2 + dx,
              y2: wall.y2 + dy,
            });
          }}
          listening={wallsEditable}
        />
        <Text
          x={(wall.x1 + wall.x2) / 2 - 30}
          y={(wall.y1 + wall.y2) / 2 - 23}
          width={60}
          height={18}
          text={`${Number(wall.lengthMeters || Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) / PIXELS_PER_METER).toFixed(2)} m`}
          align="center"
          verticalAlign="middle"
          fontSize={14}
          fill="#e8dfee"
          listening={false}
        />
      </React.Fragment>
    );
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
        draggable={objectsEditable && !locked && !placementItem && !panMode && !wallMode}
        onClick={(event) => {
          if (locked || !objectsEditable) return;
          event.cancelBubble = true;
          onObjectSelect(object.id);
        }}
        onTap={(event) => {
          if (locked || !objectsEditable) return;
          event.cancelBubble = true;
          onObjectSelect(object.id);
        }}
        onDragEnd={locked ? undefined : (event) => handleDragEnd(event, object)}
        onTransformEnd={locked ? undefined : () => handleTransformEnd(object)}
        listening={!locked && objectsEditable}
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
          onMouseDown={handleWallStart}
          onMouseMove={handleWallMove}
          onMouseUp={handleWallEnd}
          onTouchStart={handleWallStart}
          onTouchMove={handleWallMove}
          onTouchEnd={handleWallEnd}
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
            {walls.map((wall) => renderWall(wall))}
            {draftWall && (
              <Line
                points={[draftWall.x, draftWall.y, draftWall.x2, draftWall.y2]}
                stroke="#c5fe32"
                strokeWidth={5}
                dash={[10, 7]}
                listening={false}
              />
            )}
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
