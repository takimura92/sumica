/* eslint react/no-unknown-property: ["error", { "ignore": ["rotation", "position", "args", "roughness", "map", "transparent", "opacity", "scale", "object", "dispose", "intensity", "color"] }] -- React Three Fiber JSX properties are checked by its Three.js types. */
import { Asset } from 'expo-asset';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import {
  Box3, Color, Mesh, MeshStandardMaterial, OrthographicCamera, RepeatWrapping, Shape,
  SRGBColorSpace, TextureLoader, Vector3, type Group, type Material,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { flooringFor } from '../flooring';
import { furnitureCatalog, type CatalogId, type FurnitureColor, type FurniturePlacement } from '../furniture-catalog';
import { getRoomBounds } from '../layout-geometry';
import { locateOpening, roomWalls, type RoomOpening, type RoomPoint } from '../room-outline';
import { furnitureModels } from './furniture-models';
import { furnitureModelScale, roomWorldPosition, roomWorldRotation, ROOM_UNITS_PER_METER as UNIT } from './room-3d-geometry';
import { useLoader, useThree } from './three-canvas';

const WALL_THICKNESS = 0.07;
const WALL_HEIGHT = 1.65;
const CUTAWAY_HEIGHT = 0.16;

export type Room3DColors = {
  surface: string;
  secondary: string;
  window: string;
  danger: string;
  furniture: Record<FurnitureColor, string>;
};

export type Room3DSceneProps = {
  vertices: RoomPoint[];
  openings: RoomOpening[];
  furniture: FurniturePlacement[];
  floorMaterial?: string | null;
  warningIds?: ReadonlySet<string>;
  colors: Room3DColors;
  angle: number;
  zoom: number;
  onReady: () => void;
  onFurniturePress?: (id: string) => void;
};

function Camera({ angle, zoom, extent }: { angle: number; zoom: number; extent: number }) {
  const { set, size, invalidate } = useThree();
  const camera = useMemo(() => {
    const result = new OrthographicCamera(-size.width / 2, size.width / 2, size.height / 2, -size.height / 2, 0.01, 1000);
    const distance = Math.max(6, extent * 2);
    result.position.set(Math.sin(angle) * distance, distance * 1.2, Math.cos(angle) * distance);
    result.lookAt(0, 0.45, 0);
    result.zoom = Math.min(size.width, size.height) / (extent + 1.8) * zoom;
    result.updateProjectionMatrix();
    return result;
  }, [angle, extent, size.height, size.width, zoom]);
  useLayoutEffect(() => {
    set({ camera });
    invalidate();
  }, [camera, invalidate, set]);
  return null;
}

function Floor({ vertices, center, floorMaterial, colors }: {
  vertices: RoomPoint[]; center: RoomPoint; floorMaterial?: string | null; colors: Room3DColors;
}) {
  const flooring = flooringFor(floorMaterial);
  const loadedTexture = useLoader(TextureLoader, Asset.fromModule(flooring.image).uri);
  const texture = useMemo(() => {
    const result = loadedTexture.clone();
    // The native Fiber loader marks Expo GL textures as data textures.
    if ('isDataTexture' in loadedTexture && loadedTexture.isDataTexture) {
      Object.assign(result, { isDataTexture: true });
    }
    result.wrapS = RepeatWrapping;
    result.wrapT = RepeatWrapping;
    result.repeat.set(UNIT / flooring.repeat, UNIT / flooring.repeat);
    result.offset.set(center.x / flooring.repeat, -center.y / flooring.repeat);
    result.colorSpace = SRGBColorSpace;
    result.needsUpdate = true;
    return result;
  }, [center.x, center.y, flooring.repeat, loadedTexture]);
  useEffect(() => () => texture.dispose(), [texture]);
  const shape = useMemo(() => {
    const result = new Shape();
    vertices.forEach((point, index) => {
      const x = (point.x - center.x) / UNIT;
      const y = -(point.y - center.y) / UNIT;
      if (index === 0) result.moveTo(x, y);
      else result.lineTo(x, y);
    });
    result.closePath();
    return result;
  }, [vertices, center.x, center.y]);

  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh position={[0, 0, -0.09]}>
        <extrudeGeometry args={[shape, { depth: 0.08, bevelEnabled: false }]} />
        <meshStandardMaterial color={colors.secondary} roughness={1} />
      </mesh>
      <mesh>
        <shapeGeometry args={[shape]} />
        <meshStandardMaterial map={texture} roughness={1} />
      </mesh>
    </group>
  );
}

type WallPiece = { offset: number; length: number; bottom: number; height: number; color: string; glass?: boolean };

function Walls({ vertices, openings, center, angle, colors }: {
  vertices: RoomPoint[]; openings: RoomOpening[]; center: RoomPoint; angle: number; colors: Room3DColors;
}) {
  const walls = roomWalls(vertices);
  const attached = openings.map(opening => ({ opening, wallIndex: locateOpening(walls, opening) }));
  return walls.map(({ start, end, length }, wallIndex) => {
    if (!length) return null;
    const dx = (end.x - start.x) / length;
    const dz = (end.y - start.y) / length;
    // Saved outlines are clockwise in screen coordinates. Cut away camera-facing walls.
    const facing = dz * Math.sin(angle) - dx * Math.cos(angle) > 0.01;
    const height = facing ? CUTAWAY_HEIGHT : WALL_HEIGHT;
    const pieces: WallPiece[] = [];
    const wallLength = length / UNIT;
    const spans = attached.filter(item => item.wallIndex === wallIndex).map(({ opening }) => {
      const midpoint = ((opening.x - start.x) * dx + (opening.y - start.y) * dz) / UNIT;
      const halfWidth = opening.width / UNIT / 2;
      return { from: Math.max(0, midpoint - halfWidth), to: Math.min(wallLength, midpoint + halfWidth), opening };
    }).sort((a, b) => a.from - b.from);
    const add = (from: number, to: number, bottom: number, top: number, color: string, glass = false) => {
      if (to > from && top > bottom) pieces.push({ offset: (from + to) / 2, length: to - from, bottom, height: top - bottom, color, glass });
    };
    let cursor = 0;
    for (const span of spans) {
      const from = Math.max(cursor, span.from);
      if (span.to <= from) continue;
      add(cursor, from, 0, height, colors.surface);
      if (span.opening.structure_type === 'window') {
        const sill = facing ? 0.045 : 0.65;
        const top = facing ? height : 1.43;
        add(from, span.to, 0, sill, colors.surface);
        add(from, span.to, top, height, colors.surface);
        add(from, span.to, sill, top, colors.window, true);
      } else {
        add(from, span.to, 0, 0.025, colors.secondary);
      }
      cursor = span.to;
    }
    add(cursor, wallLength, 0, height, colors.surface);
    return (
      <group key={wallIndex} position={roomWorldPosition(start, center)}
        rotation={[0, -Math.atan2(dz, dx), 0]}>
        {pieces.map((piece, index) => (
          <mesh key={index} position={[piece.offset, piece.bottom + piece.height / 2, 0]}>
            <boxGeometry args={[piece.length, piece.height, piece.glass ? WALL_THICKNESS / 2 : WALL_THICKNESS]} />
            <meshStandardMaterial color={piece.color} roughness={0.9} transparent={!!piece.glass}
              opacity={piece.glass ? 0.55 : 1} />
          </mesh>
        ))}
      </group>
    );
  });
}

// Recolor the main color family while retaining the model's small details and shading.
function matchesBaseColor(color: Color, base: Color, hueTolerance: number) {
  const original = color.getHSL({ h: 0, s: 0, l: 0 });
  const expected = base.getHSL({ h: 0, s: 0, l: 0 });
  if (expected.s < 0.22) {
    return original.s < 0.37 && Math.abs(original.l - expected.l) < 0.35;
  }
  const hue = Math.abs(original.h - expected.h);
  return original.s > 0.12 && Math.min(hue, 1 - hue) < hueTolerance;
}

function FurnitureModel({ item, source, center, colors, warning, onPress }: {
  item: FurniturePlacement; source: Group; center: RoomPoint; colors: Room3DColors;
  warning: boolean; onPress?: (id: string) => void;
}) {
  const baseColor = colors.furniture[furnitureCatalog[item.catalog_id].color];
  const selectedColor = colors.furniture[item.color] ?? baseColor;
  const { model, size, origin, materials } = useMemo(() => {
    const model = source.clone(true);
    const box = new Box3().setFromObject(model);
    const center = box.getCenter(new Vector3());
    const materials: Material[] = [];
    const recolor = selectedColor !== baseColor;
    if (warning || recolor) {
      const base = new Color(baseColor);
      model.traverse(object => {
        if (!(object instanceof Mesh)) return;
        // The original bed blanket uses an olive hue, unlike the other catalog greens.
        const hueTolerance = item.catalog_id === 'bed' ? 0.18 : 0.115;
        const original = Array.isArray(object.material) ? object.material : [object.material];
        const next = original.map(material => {
          if (!(material instanceof MeshStandardMaterial)) return material;
          if (!warning && !matchesBaseColor(material.color, base, hueTolerance)) return material;
          const copy = material.clone();
          if (warning) copy.color.set(colors.danger);
          else copy.color.set(selectedColor);
          materials.push(copy);
          return copy;
        });
        object.material = Array.isArray(object.material) ? next : next[0];
      });
    }
    return {
      model, size: box.getSize(new Vector3()), origin: new Vector3(center.x, box.min.y, center.z), materials,
    };
  }, [source, selectedColor, baseColor, warning, colors.danger, item.catalog_id]);
  useEffect(() => () => { materials.forEach(material => material.dispose()); }, [materials]);
  const [sx, sy, sz] = furnitureModelScale(item.width, item.depth, size);

  return (
    <group position={roomWorldPosition(item, center, 0.004)}
      rotation={[0, roomWorldRotation(item.rotation), 0]}
      onClick={onPress ? event => { event.stopPropagation(); onPress(item.id); } : undefined}>
      <group scale={[sx, sy, sz]}>
        <primitive object={model} position={[-origin.x, -origin.y, -origin.z]} dispose={null} />
      </group>
    </group>
  );
}

export function Room3DScene({ vertices, openings, furniture, floorMaterial, warningIds, colors, angle, zoom, onReady, onFurniturePress }: Room3DSceneProps) {
  const bounds = getRoomBounds(vertices);
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.depth / 2 };
  const ids = useMemo(() => [...new Set(furniture.map(item => item.catalog_id))], [furniture]);
  const urls = useMemo(() => ids.map(id => Asset.fromModule(furnitureModels[id]).uri), [ids]);
  const loaded = useLoader(GLTFLoader, urls);
  const models = new Map<CatalogId, Group>(ids.map((id, index) => [id, loaded[index].scene]));

  useEffect(() => { onReady(); }, [onReady]);

  return (
    <>
      <Camera angle={angle} zoom={zoom} extent={Math.hypot(bounds.width, bounds.depth) / UNIT} />
      <ambientLight intensity={1.5} />
      <directionalLight position={[4, 8, 5]} intensity={2.2} />
      <directionalLight position={[-4, 3, -5]} intensity={0.75} />
      <Floor vertices={vertices} center={center} floorMaterial={floorMaterial} colors={colors} />
      <Walls vertices={vertices} openings={openings} center={center} angle={angle} colors={colors} />
      {furniture.map(item => (
        <FurnitureModel key={item.id} item={item} source={models.get(item.catalog_id)!} center={center}
          colors={colors} warning={!!warningIds?.has(item.id)} onPress={onFurniturePress} />
      ))}
    </>
  );
}
