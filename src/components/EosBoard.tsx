import React, { useMemo, useRef, useState } from 'react';
import { BoardSkinId, getBoardSkin } from '../engine/boardThemes';
import {
  buildOccupancyMap,
  COLS,
  getTargetsInRange,
  NEIGHBORS,
  NUM_COLS,
  NUM_ROWS,
  Piece,
  PieceType,
  SPOT_BY_KEY,
  SPOTS,
  spotSvgCoords,
} from '../engine/eos';
import { PieceArtGroup, PieceStyle } from './PieceArt';

export interface HintHighlight {
  pieceId: string;
  destKey: number | null;
  targetIds: string[];
}

export interface CaptureEffect {
  id: string;
  spotKey: number;
  points: number;
  side: 'red' | 'blue';
}

export interface EosBoardProps {
  pieces: readonly Piece[];
  selectedPieceId: string | null;
  lastMove: { fromKey: number; toKey: number } | null;
  attackKeys: Set<number>;
  advanceKeys: Set<number>;
  capturableTargetIds: Set<string>;
  threatenedSupremoIds?: Set<string>;
  captureEffects?: readonly CaptureEffect[];
  focusedSpotKey?: number | null;
  hint?: HintHighlight | null;
  pieceStyle?: PieceStyle;
  boardSkin?: BoardSkinId;
  showLabels?: boolean;
  highlightType?: PieceType | null;
  enablePinchZoom?: boolean;
  flipped?: boolean;
  interactive?: boolean;
  turnSide?: 'red' | 'blue';
  onSelectPiece?: (pieceId: string) => void;
  onInspectPiece?: (piece: Piece | null) => void;
  onClickSpot?: (spotKey: number) => void;
  onMoveToSpot?: (spotKey: number) => void;
  onCaptureTarget?: (targetId: string) => void;
  onDeselect?: () => void;
  blurred?: boolean;
}

export const EosBoard: React.FC<EosBoardProps> = ({
  pieces,
  selectedPieceId,
  lastMove,
  attackKeys,
  advanceKeys,
  capturableTargetIds,
  threatenedSupremoIds,
  captureEffects = [],
  focusedSpotKey = null,
  hint = null,
  pieceStyle = 'figurine',
  boardSkin = 'classic',
  showLabels = true,
  highlightType = null,
  enablePinchZoom = true,
  flipped = false,
  interactive = true,
  turnSide,
  onSelectPiece,
  onInspectPiece,
  onClickSpot,
  onMoveToSpot,
  onCaptureTarget,
  onDeselect,
  blurred = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const handledByPointerRef = useRef<{ pieceId: string; shouldSkipClick: boolean } | null>(null);
  const lastDragEndMsRef = useRef<number>(0);
  const [hoveredMoveKey, setHoveredMoveKey] = useState<number | null>(null);
  const [hoveredPieceId, setHoveredPieceId] = useState<string | null>(null);
  const [pinchZoom, setPinchZoom] = useState<{ scale: number; x: number; y: number }>({
    scale: 1,
    x: 0,
    y: 0,
  });
  const pinchStartRef = useRef<{
    dist: number;
    scale: number;
    midX: number;
    midY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const panStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number } | null>(null);
  const skin = useMemo(() => getBoardSkin(boardSkin), [boardSkin]);
  const [dragState, setDragState] = useState<{
    pieceId: string;
    x: number;
    y: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  const connectorLines = useMemo(() => {
    const lines: { key: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    const seen = new Set<string>();
    for (const spot of SPOTS) {
      const p1 = spotSvgCoords(spot, flipped);
      const nbs = NEIGHBORS.get(spot.key) || [];
      for (const nbKey of nbs) {
        const edgeId = spot.key < nbKey ? `${spot.key}-${nbKey}` : `${nbKey}-${spot.key}`;
        if (seen.has(edgeId)) continue;
        seen.add(edgeId);
        const nbSpot = SPOT_BY_KEY.get(nbKey)!;
        const p2 = spotSvgCoords(nbSpot, flipped);
        lines.push({ key: edgeId, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
      }
    }
    return lines;
  }, [flipped]);

  const pieceBySpot = useMemo(() => {
    const map = new Map<number, Piece>();
    for (const p of pieces) map.set(p.spotKey, p);
    return map;
  }, [pieces]);

  // Render highlighted, hovered, selected, or dragged pieces last so they sit cleanly on top
  const orderedPieces = useMemo(() => {
    if (!highlightType && !selectedPieceId && !hoveredPieceId && !dragState) {
      return pieces;
    }
    const rankOf = (p: Piece) => {
      if (dragState?.pieceId === p.id) return 4;
      if (p.id === selectedPieceId) return 3;
      if (p.id === hoveredPieceId) return 2;
      if (highlightType && p.type === highlightType) return 1;
      return 0;
    };
    return [...pieces].sort((a, b) => rankOf(a) - rankOf(b));
  }, [pieces, highlightType, selectedPieceId, hoveredPieceId, dragState]);

  const colLabels = useMemo(() => {
    const arr: { label: string; x: number }[] = [];
    for (let c = 0; c < NUM_COLS; c++) {
      const viewCol = flipped ? NUM_COLS - 1 - c : c;
      arr.push({ label: COLS[c], x: 34 + viewCol * 40 });
    }
    return arr;
  }, [flipped]);

  const rowLabels = useMemo(() => {
    const arr: { label: string; y: number }[] = [];
    for (let r = 1; r <= NUM_ROWS; r++) {
      const viewY = flipped ? 34 + (r - 1) * 40 : 34 + (NUM_ROWS - r) * 40;
      arr.push({ label: String(r), y: viewY });
    }
    return arr;
  }, [flipped]);

  const hintArrow = useMemo(() => {
    if (!hint || hint.destKey === null) return null;
    const hp = pieces.find((p) => p.id === hint.pieceId);
    if (!hp) return null;
    const s1 = SPOT_BY_KEY.get(hp.spotKey);
    const s2 = SPOT_BY_KEY.get(hint.destKey);
    if (!s1 || !s2) return null;
    return {
      from: spotSvgCoords(s1, flipped),
      to: spotSvgCoords(s2, flipped),
    };
  }, [hint, pieces, flipped]);

  // Tactical Straight-Diagonal LOS Preview: when hovering a legal Attack dot,
  // preview which enemies would sit in capture range from that circle!
  const hoverLosPreview = useMemo(() => {
    if (!interactive || !selectedPieceId || hoveredMoveKey === null) return null;
    if (!attackKeys.has(hoveredMoveKey)) return null;
    const piece = pieces.find((p) => p.id === selectedPieceId);
    if (!piece) return null;
    const destSpot = SPOT_BY_KEY.get(hoveredMoveKey);
    if (!destSpot) return null;

    const virtualPieces = pieces.map((p) =>
      p.id === piece.id ? { ...p, spotKey: hoveredMoveKey, hasMoved: true } : p
    );
    const occ = buildOccupancyMap(virtualPieces);
    const virtualPiece = virtualPieces.find((p) => p.id === piece.id)!;
    const targets = getTargetsInRange(occ, virtualPiece);
    if (targets.length === 0) return null;

    const originPt = spotSvgCoords(destSpot, flipped);
    const lines = targets.map((t) => {
      const tSpot = SPOT_BY_KEY.get(t.spotKey)!;
      const tPt = spotSvgCoords(tSpot, flipped);
      return { id: t.id, x1: originPt.x, y1: originPt.y, x2: tPt.x, y2: tPt.y };
    });

    return {
      targetIds: new Set(targets.map((t) => t.id)),
      lines,
    };
  }, [interactive, selectedPieceId, hoveredMoveKey, attackKeys, pieces, flipped]);

  // Convert client pointer position to SVG viewBox coordinates (works under CSS rotation & zoom)
  const clientToSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM?.();
    if (ctm && typeof DOMPoint !== 'undefined') {
      try {
        const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
        return { x: pt.x, y: pt.y };
      } catch {
        // fallback below if matrix is singular
      }
    }
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const vx = -18 + ((clientX - rect.left) / rect.width) * 742;
    const vy = -6 + ((clientY - rect.top) / rect.height) * 574;
    return { x: vx, y: vy };
  };

  const findNearestLegalSpot = (svgX: number, svgY: number): number | null => {
    let bestKey: number | null = null;
    let bestDist = 30;
    for (const spot of SPOTS) {
      if (!attackKeys.has(spot.key) && !advanceKeys.has(spot.key)) continue;
      const pt = spotSvgCoords(spot, flipped);
      const d = Math.hypot(pt.x - svgX, pt.y - svgY);
      if (d < bestDist) {
        bestDist = d;
        bestKey = spot.key;
      }
    }
    return bestKey;
  };

  const tryDeselect = () => {
    if (!interactive || !onDeselect) return;
    if (performance.now() - lastDragEndMsRef.current < 120) return;
    onDeselect();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const pt = clientToSvg(e.clientX, e.clientY);
    if (!pt) return;
    const moved =
      dragState.moved || Math.hypot(pt.x - dragState.startX, pt.y - dragState.startY) > 7;
    if (moved && !dragState.moved) {
      try {
        svgRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // ignore if pointer capture is unsupported
      }
    }
    setDragState((prev) => (prev ? { ...prev, x: pt.x, y: pt.y, moved } : null));
    const snap = findNearestLegalSpot(pt.x, pt.y);
    setHoveredMoveKey(snap);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    if (dragState.moved) {
      try {
        svgRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (handledByPointerRef.current?.pieceId === dragState.pieceId) {
        handledByPointerRef.current.shouldSkipClick = true;
      }
      lastDragEndMsRef.current = performance.now();
      const pt = clientToSvg(e.clientX, e.clientY);
      const dropX = pt ? pt.x : dragState.x;
      const dropY = pt ? pt.y : dragState.y;
      const snap = findNearestLegalSpot(dropX, dropY);
      if (onMoveToSpot && snap !== null && (attackKeys.has(snap) || advanceKeys.has(snap))) {
        onMoveToSpot(snap);
      }
    }
    setDragState(null);
    setHoveredMoveKey(null);
  };

  const clampPan = (scale: number, x: number, y: number) => {
    const maxOffset = (scale - 1) * 180;
    return {
      scale,
      x: Math.max(-maxOffset, Math.min(maxOffset, x)),
      y: Math.max(-maxOffset, Math.min(maxOffset, y)),
    };
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!enablePinchZoom) return;
    if (e.touches.length === 2) {
      setDragState(null);
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = {
        dist: Math.hypot(dx, dy) || 1,
        scale: pinchZoom.scale,
        midX: (e.touches[0].clientX + e.touches[1].clientX) / 2,
        midY: (e.touches[0].clientY + e.touches[1].clientY) / 2,
        panX: pinchZoom.x,
        panY: pinchZoom.y,
      };
      panStartRef.current = null;
    } else if (e.touches.length === 1 && pinchZoom.scale > 1.05 && !dragState) {
      panStartRef.current = {
        clientX: e.touches[0].clientX,
        clientY: e.touches[0].clientY,
        panX: pinchZoom.x,
        panY: pinchZoom.y,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!enablePinchZoom) return;
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy) || 1;
      const nextScale = Math.max(
        1,
        Math.min(2.3, pinchStartRef.current.scale * (dist / pinchStartRef.current.dist))
      );
      const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
      const nx = pinchStartRef.current.panX + (midX - pinchStartRef.current.midX);
      const ny = pinchStartRef.current.panY + (midY - pinchStartRef.current.midY);
      setPinchZoom(nextScale <= 1.02 ? { scale: 1, x: 0, y: 0 } : clampPan(nextScale, nx, ny));
    } else if (e.touches.length === 1 && panStartRef.current && pinchZoom.scale > 1.05 && !dragState) {
      const nx = panStartRef.current.panX + (e.touches[0].clientX - panStartRef.current.clientX);
      const ny = panStartRef.current.panY + (e.touches[0].clientY - panStartRef.current.clientY);
      setPinchZoom(clampPan(pinchZoom.scale, nx, ny));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) pinchStartRef.current = null;
    if (e.touches.length === 0) panStartRef.current = null;
  };

  return (
    <div
      style={{ position: 'relative', overflow: 'hidden', borderRadius: '12px' }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {pinchZoom.scale > 1.05 && (
        <button
          type="button"
          onClick={() => setPinchZoom({ scale: 1, x: 0, y: 0 })}
          className="eos-pill-btn mono"
          style={{
            position: 'absolute',
            top: '8px',
            right: '8px',
            zIndex: 12,
            padding: '4px 9px',
            fontSize: '0.68rem',
            background: 'rgba(5, 10, 20, 0.85)',
          }}
        >
          Reset {pinchZoom.scale.toFixed(1)}×
        </button>
      )}
      <svg
      ref={svgRef}
      id="board"
      className="eos-board-svg"
      viewBox="-18 -6 742 574"
      role="img"
      aria-label="EOS Philippine Chess Board"
      style={{
        width: '100%',
        height: 'auto',
        display: 'block',
        userSelect: 'none',
        touchAction: dragState || pinchZoom.scale > 1.05 ? 'none' : 'manipulation',
        filter: blurred ? 'blur(3.5px) brightness(0.75)' : 'none',
        transform:
          pinchZoom.scale > 1.01
            ? `translate(${pinchZoom.x}px, ${pinchZoom.y}px) scale(${pinchZoom.scale})`
            : undefined,
        transformOrigin: 'center center',
        transition: pinchStartRef.current || panStartRef.current ? 'none' : 'filter 200ms ease, transform 140ms ease',
      }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        setDragState(null);
        setHoveredMoveKey(null);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          tryDeselect();
        }
      }}
    >
      <defs>
        <radialGradient id={`eosFeltGrad-${boardSkin}`} cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor={skin.boardInner} />
          <stop offset="100%" stopColor={skin.boardOuter} />
        </radialGradient>
        <pattern id={`eosWeave-${boardSkin}`} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 0 16 L 16 0 M -4 4 L 4 -4 M 12 20 L 20 12" stroke="rgba(255,255,255,0.035)" strokeWidth="1" />
        </pattern>
        <radialGradient id={`eosDiscGrad-${boardSkin}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={skin.discFillTop} />
          <stop offset="100%" stopColor={skin.discFillBot} />
        </radialGradient>
        <filter id="pieceShadow" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="2.2" stdDeviation="2.2" floodColor="rgba(0,0,0,0.34)" />
        </filter>
        <marker
          id="hintArrowHead"
          markerWidth="7"
          markerHeight="7"
          refX="5"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 7 3.5, 0 7" fill="#38bdf8" />
        </marker>
      </defs>

      {/* Outer board coordinate gutter */}
      <rect
        x="-18"
        y="-6"
        width="742"
        height="574"
        rx="14"
        fill={skin.gutterBg}
        stroke={skin.gutterStroke}
        strokeWidth="1.5"
      />

      {/* Board Felt Surface + subtle woven texture */}
      <rect
        x="0"
        y="0"
        width="708"
        height="548"
        rx="10"
        fill={`url(#eosFeltGrad-${boardSkin})`}
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
        onClick={tryDeselect}
      />
      <rect
        x="0"
        y="0"
        width="708"
        height="548"
        rx="10"
        fill={`url(#eosWeave-${boardSkin})`}
        pointerEvents="none"
      />

      {/* Coordinate labels */}
      <g
        fill={skin.coordFill}
        fontSize="10.5"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        {colLabels.map((c) => (
          <text key={c.label} x={c.x} y={561} textAnchor="middle">
            {c.label}
          </text>
        ))}
        {rowLabels.map((r) => (
          <text key={r.label} x={-9} y={r.y + 3.5} textAnchor="middle">
            {r.label}
          </text>
        ))}
      </g>

      {/* Diagonal lattice connector lines */}
      <g stroke={skin.gridLine} strokeWidth="2.2" strokeLinecap="round">
        {connectorLines.map((line) => (
          <line key={line.key} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
        ))}
      </g>

      {/* 111 Empty circle discs + move indicators */}
      {SPOTS.map((spot) => {
        const { x, y } = spotSvgCoords(spot, flipped);
        const occupant = pieceBySpot.get(spot.key);
        const isLastMoveSpot =
          lastMove !== null &&
          (lastMove.fromKey === spot.key || lastMove.toKey === spot.key);
        const isSelectedSpot = occupant !== undefined && occupant.id === selectedPieceId;
        const isHintDest = hint?.destKey === spot.key;
        const isHintPieceSpot = occupant !== undefined && hint?.pieceId === occupant.id;
        const isAttackDest = attackKeys.has(spot.key);
        const isAdvanceDest = advanceKeys.has(spot.key);
        const isHoveredDest = hoveredMoveKey === spot.key && (isAttackDest || isAdvanceDest);
        const isKeyboardFocused = focusedSpotKey === spot.key;
        const canClickMove = interactive && (isAttackDest || isAdvanceDest);

        return (
          <g
            key={spot.key}
            data-k={spot.key}
            data-coord={spot.coord}
            style={{ cursor: canClickMove ? 'pointer' : 'default' }}
            onPointerEnter={() => {
              if (canClickMove) setHoveredMoveKey(spot.key);
            }}
            onPointerLeave={() => {
              if (hoveredMoveKey === spot.key) setHoveredMoveKey(null);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (!interactive) return;
              if (onClickSpot) {
                onClickSpot(spot.key);
                return;
              }
              if (canClickMove && onMoveToSpot) {
                setHoveredMoveKey(null);
                onMoveToSpot(spot.key);
              } else if (!occupant) {
                tryDeselect();
              }
            }}
          >
            <circle
              cx={x}
              cy={y}
              r={26.5}
              fill={
                isSelectedSpot
                  ? '#f6dc8a'
                  : isHoveredDest
                    ? '#fef3c7'
                    : isHintPieceSpot || isHintDest
                      ? '#bae6fd'
                      : `url(#eosDiscGrad-${boardSkin})`
              }
              stroke={
                isKeyboardFocused
                  ? '#38bdf8'
                  : isHintPieceSpot || isHintDest
                    ? '#0284c7'
                    : isSelectedSpot || isLastMoveSpot
                      ? '#e8b62c'
                      : skin.discStroke
              }
              strokeWidth={
                isKeyboardFocused
                  ? 3.2
                  : isHintPieceSpot || isHintDest || isSelectedSpot || isLastMoveSpot
                    ? 2.6
                    : 1
              }
            />

            {/* Attack destination: solid gold dot */}
            {isAttackDest && (
              <circle
                cx={x}
                cy={y}
                r={isHoveredDest ? 9.5 : 7.5}
                fill="#d9a21b"
                stroke="#8a6408"
                strokeWidth={1.6}
              />
            )}

            {/* Advance destination: dashed dark-green ring */}
            {isAdvanceDest && (
              <circle
                cx={x}
                cy={y}
                r={isHoveredDest ? 12 : 10.5}
                fill="rgba(15, 106, 59, 0.12)"
                stroke="#0f6a3b"
                strokeWidth={2.5}
                strokeDasharray="4 3"
              />
            )}

            {/* Invisible wider hit target for smooth clicking */}
            {canClickMove && <circle cx={x} cy={y} r={26.5} fill="transparent" />}
          </g>
        );
      })}

      {/* Tactical Straight-Diagonal Line-of-Sight Preview */}
      {hoverLosPreview && (
        <g pointerEvents="none">
          {hoverLosPreview.lines.map((ln) => (
            <line
              key={ln.id}
              x1={ln.x1}
              y1={ln.y1}
              x2={ln.x2}
              y2={ln.y2}
              stroke="#fb7185"
              strokeWidth={2.8}
              strokeDasharray="5 4"
              opacity={0.88}
            />
          ))}
        </g>
      )}

      {/* Coach Hint Arrow */}
      {hintArrow && (
        <line
          x1={hintArrow.from.x}
          y1={hintArrow.from.y}
          x2={hintArrow.to.x}
          y2={hintArrow.to.y}
          stroke="#38bdf8"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray="6 4"
          markerEnd="url(#hintArrowHead)"
          opacity={0.9}
          pointerEvents="none"
        />
      )}

      {/* Pieces (sorted so highlighted/hovered/selected/dragged piece renders on top) */}
      {orderedPieces.map((piece) => {
        const spot = SPOT_BY_KEY.get(piece.spotKey);
        if (!spot) return null;
        const basePt = spotSvgCoords(spot, flipped);
        const isDraggingThis = dragState?.pieceId === piece.id && dragState.moved;
        const x = isDraggingThis ? dragState.x : basePt.x;
        const y = isDraggingThis ? dragState.y : basePt.y;

        const isSelected = piece.id === selectedPieceId;
        const isHovered = piece.id === hoveredPieceId;
        const matchesTypeFilter = highlightType !== null && piece.type === highlightType;
        const isDimmed = highlightType !== null && piece.type !== highlightType && !isSelected && !isHovered;
        const isHighlighted = matchesTypeFilter || isHovered;
        const isCapturable = capturableTargetIds.has(piece.id);
        const isLosPreviewTarget = hoverLosPreview?.targetIds.has(piece.id) ?? false;
        const isSupremoThreatened = threatenedSupremoIds?.has(piece.id) ?? false;
        const isHintTarget = hint?.targetIds.includes(piece.id) ?? false;
        const isOwnTurnPiece = turnSide === piece.side;
        const isClickable =
          interactive && (isCapturable || (isOwnTurnPiece && Boolean(onSelectPiece)));

        return (
          <g
            key={piece.id}
            data-piece={piece.id}
            className={`eos-piece-node${isDraggingThis ? ' eos-dragging' : ''}${
              isDimmed ? ' eos-piece-dimmed' : ''
            }`}
            style={{
              transform: `translate(${x}px, ${y}px)`,
              cursor: isDraggingThis ? 'grabbing' : isClickable ? 'pointer' : 'help',
              pointerEvents: isDraggingThis ? 'none' : 'auto',
              touchAction: interactive && isOwnTurnPiece && !isCapturable ? 'none' : 'manipulation',
            }}
            onPointerEnter={() => {
              setHoveredPieceId(piece.id);
              onInspectPiece?.(piece);
            }}
            onPointerLeave={() => {
              setHoveredPieceId((prev) => (prev === piece.id ? null : prev));
            }}
            onPointerDown={(e) => {
              onInspectPiece?.(piece);
              if (!interactive || !isOwnTurnPiece || isCapturable) return;
              const pt = clientToSvg(e.clientX, e.clientY);
              if (!pt) return;
              const wasAlreadySelected = piece.id === selectedPieceId;
              if (onSelectPiece && !wasAlreadySelected) {
                onSelectPiece(piece.id);
              }
              handledByPointerRef.current = {
                pieceId: piece.id,
                shouldSkipClick: !wasAlreadySelected,
              };
              setDragState({
                pieceId: piece.id,
                x: basePt.x,
                y: basePt.y,
                startX: pt.x,
                startY: pt.y,
                moved: false,
              });
            }}
            onClick={(e) => {
              e.stopPropagation();
              onInspectPiece?.(piece);
              if (!interactive) return;
              if (isCapturable && onCaptureTarget) {
                handledByPointerRef.current = null;
                onCaptureTarget(piece.id);
              } else if (isOwnTurnPiece && onSelectPiece) {
                const hp = handledByPointerRef.current;
                handledByPointerRef.current = null;
                if (hp && hp.pieceId === piece.id && hp.shouldSkipClick) {
                  return;
                }
                onSelectPiece(piece.id);
              }
            }}
          >
            {/* Highlight spotlight ring (when hovered or matching rank filter) */}
            {isHighlighted && !isCapturable && (
              <circle
                cx={0}
                cy={0}
                r={26}
                fill={matchesTypeFilter ? 'rgba(56, 189, 248, 0.2)' : 'rgba(253, 224, 71, 0.14)'}
                stroke={matchesTypeFilter ? '#38bdf8' : '#fde047'}
                strokeWidth={2.4}
                pointerEvents="none"
              />
            )}

            {/* Supremo danger aura */}
            {isSupremoThreatened && (
              <circle
                cx={0}
                cy={0}
                r={26.5}
                fill="rgba(244, 63, 94, 0.22)"
                stroke="#f43f5e"
                strokeWidth={2.5}
                className="eos-danger-aura"
                pointerEvents="none"
              />
            )}

            {/* Hit disc so clicking anywhere on the piece silhouette registers */}
            <circle cx={0} cy={0} r={22} fill="transparent" />

            <g
              filter="url(#pieceShadow)"
              className={`eos-piece-inner${isSelected ? ' eos-is-selected' : ''}${
                isHighlighted ? ' eos-is-highlighted' : ''
              }${isClickable ? ' eos-can-interact' : ''}`}
            >
              <PieceArtGroup
                type={piece.type}
                side={piece.side}
                pieceStyle={pieceStyle}
                boardSkin={boardSkin}
                isSelected={isSelected}
                isHighlighted={isHighlighted}
                showLabels={showLabels}
                uid={piece.id}
              />
            </g>

            {/* LOS Hover Preview Target Ring */}
            {isLosPreviewTarget && !isCapturable && (
              <circle
                cx={0}
                cy={0}
                r={25}
                fill="rgba(251, 113, 133, 0.16)"
                stroke="#fb7185"
                strokeWidth={2.6}
                strokeDasharray="4 3"
                pointerEvents="none"
              />
            )}

            {/* Hint target highlight */}
            {isHintTarget && !isCapturable && (
              <circle
                cx={0}
                cy={0}
                r={25}
                fill="none"
                stroke="#38bdf8"
                strokeWidth={2.5}
                strokeDasharray="4 3"
                pointerEvents="none"
              />
            )}

            {/* Capturable enemy pulsing crosshair target */}
            {isCapturable && (
              <g className="eos-target-pulse" pointerEvents="none">
                <circle
                  cx={0}
                  cy={0}
                  r={25}
                  fill="rgba(255, 46, 58, 0.14)"
                  stroke="#ff2e3a"
                  strokeWidth={3.2}
                />
                <line x1={-28} y1={0} x2={-21} y2={0} stroke="#ff2e3a" strokeWidth={2.6} strokeLinecap="round" />
                <line x1={21} y1={0} x2={28} y2={0} stroke="#ff2e3a" strokeWidth={2.6} strokeLinecap="round" />
                <line x1={0} y1={-28} x2={0} y2={-21} stroke="#ff2e3a" strokeWidth={2.6} strokeLinecap="round" />
                <line x1={0} y1={21} x2={0} y2={28} stroke="#ff2e3a" strokeWidth={2.6} strokeLinecap="round" />
              </g>
            )}
          </g>
        );
      })}

      {/* Capture Impact Bursts + Floating Score Popups */}
      {captureEffects.map((fx) => {
        const spot = SPOT_BY_KEY.get(fx.spotKey);
        if (!spot) return null;
        const { x, y } = spotSvgCoords(spot, flipped);
        const color = fx.side === 'red' ? '#fda4af' : '#93c5fd';
        return (
          <g key={fx.id} transform={`translate(${x}, ${y})`} pointerEvents="none">
            <circle
              cx={0}
              cy={0}
              r={18}
              fill="none"
              stroke="#fde047"
              className="eos-capture-burst"
            />
            <text
              x={0}
              y={-6}
              textAnchor="middle"
              fill={color}
              stroke="#09111e"
              strokeWidth={3}
              paintOrder="stroke"
              fontSize="14"
              fontWeight="900"
              fontFamily="JetBrains Mono, monospace"
              className="eos-score-float"
            >
              +{fx.points}
            </text>
          </g>
        );
      })}
      </svg>
    </div>
  );
};
