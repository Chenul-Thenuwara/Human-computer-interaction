/** Photographed surfaces from public/library/materials. `size` is metres per repeat and `color` the average colour. */
export const MATERIALS = {
  laminate_floor_02: { label: "Oak laminate", size: 1.7, color: "#9b8063", use: "fw" },
  wood_floor: { label: "Oak boards", size: 1.7, color: "#806042", use: "fw" },
  wood_floor_worn: { label: "Honey boards", size: 2.0, color: "#89582f", use: "fw" },
  dark_wooden_planks: { label: "Dark boards", size: 2.0, color: "#534a3f", use: "fw" },
  herringbone_parquet: { label: "Herringbone parquet", size: 3.4, color: "#93704d", use: "fw" },
  diagonal_parquet: { label: "Fine parquet", size: 2.36, color: "#a46636", use: "fw" },
  rectangular_parquet: { label: "Strip parquet", size: 2.25, color: "#775c33", use: "fw" },
  marble_01: { label: "Marble", size: 1.5, color: "#b19d7a", use: "fw" },
  marble_tiles: { label: "Marble mosaic", size: 2.0, color: "#8c8172", use: "fw" },
  interior_tiles: { label: "Diagonal tiles", size: 1.9, color: "#aa9884", use: "fw" },
  floor_tiles_06: { label: "Chequered tiles", size: 3.0, color: "#796f6b", use: "f" },
  floor_tiles_02: { label: "Stone tiles", size: 4.0, color: "#9e907e", use: "fw" },
  brown_floor_tiles: { label: "Brown tiles", size: 1.7, color: "#896e54", use: "fw" },
  terracotta_floor_tiles: { label: "Terracotta tiles", size: 2.08, color: "#4d271a", use: "f" },
  terrazzo_tiles: { label: "Terrazzo", size: 2.0, color: "#896d57", use: "fw" },
  granite_tile_03: { label: "Granite tiles", size: 1.8, color: "#635a51", use: "fw" },
  checkered_pavement_tiles: { label: "Black and tan tiles", size: 2.0, color: "#574b3f", use: "f" },
  concrete_floor_02: { label: "Polished concrete", size: 2.0, color: "#786e5b", use: "fw" },
  curly_teddy_natural: { label: "Soft carpet", size: 0.34, color: "#e9d3bb", use: "f" },
  beige_wall_001: { label: "Smooth paint", size: 3.0, color: "#9e8c78", use: "w" },
  plastered_wall: { label: "Fine plaster", size: 2.0, color: "#b0a89c", use: "w" },
  white_stucco: { label: "White stucco", size: 2.0, color: "#d7d3d0", use: "w" },
  grey_plaster: { label: "Rough plaster", size: 1.0, color: "#8c8675", use: "w" },
  white_plaster_02: { label: "Aged plaster", size: 1.0, color: "#8e877a", use: "w" },
  concrete_wall_008: { label: "Concrete panels", size: 2.71, color: "#8d8570", use: "w" },
  red_brick: { label: "Red brick", size: 1.4, color: "#8e6750", use: "w" },
  red_brick_03: { label: "Dark brick", size: 1.0, color: "#6a534b", use: "w" },
  painted_brick: { label: "Painted brick", size: 1.8, color: "#789faa", use: "w" },
  patterned_plaster_wall: { label: "Rustic brick", size: 1.8, color: "#b59a85", use: "w" },
  white_sandstone_blocks_02: { label: "Sandstone blocks", size: 2.0, color: "#b3a490", use: "w" },
  rectangular_facade_tiles: { label: "Slim facade tiles", size: 2.0, color: "#58564f", use: "w" },
  wood_planks: { label: "Wood panelling", size: 1.5, color: "#795839", use: "w" },
  oak_veneer_01: { label: "Oak veneer", size: 1.83, color: "#a17e57", use: "w" },
  plywood: { label: "Plywood", size: 0.5, color: "#7e6140", use: "w" },
  rough_linen: { label: "Linen wallpaper", size: 0.27, color: "#91abcd", use: "w" },
  clay_roof_tiles_02: { label: "Clay tiles", size: 2.5, color: "#91502b", use: "r" },
  roof_slates_02: { label: "Slate", size: 3.0, color: "#908675", use: "r" },
  grey_roof_tiles_02: { label: "Grey shingles", size: 1.5, color: "#787a78", use: "r" },
  box_profile_metal_sheet: { label: "Metal sheets", size: 2.0, color: "#6a2617", use: "rw" },
  thatch_roof_angled: { label: "Thatch", size: 0.54, color: "#545049", use: "r" },
  leafy_grass: { label: "Grass", size: 2.0, color: "#978359", use: "g" },
  concrete_pavement: { label: "Paving slabs", size: 1.8, color: "#7f7466", use: "g" },
  brick_pavement_02: { label: "Brick paving", size: 2.0, color: "#504941", use: "g" },
  cobblestone_floor_04: { label: "Cobbles", size: 1.5, color: "#8a7d62", use: "g" },
  gravel_floor_02: { label: "Gravel", size: 2.0, color: "#aaa69b", use: "g" },
  clean_asphalt: { label: "Asphalt", size: 2.1, color: "#454646", use: "g" },
  wood_floor_deck: { label: "Decking", size: 1.8, color: "#6e340e", use: "gw" },
  farm_soil: { label: "Soil", size: 2.0, color: "#583f28", use: "g" },
  slate_driveway: { label: "Crazy paving", size: 2.09, color: "#514d4b", use: "g" },
  weathered_planks: { label: "Weathered boards", size: 2.0, color: "#50433b", use: "gw" },
} satisfies Record<string, { label: string; size: number; color: string; use: string }>;

export type MaterialId = keyof typeof MATERIALS;

/** What a surface is made of, by letter in `use`. */
const USES = { floor: "f", wall: "w" } as const;

export const materialsFor = (use: keyof typeof USES) =>
  (Object.keys(MATERIALS) as MaterialId[]).filter(id => MATERIALS[id].use.includes(USES[use]));

export const isMaterial = (id: unknown): id is MaterialId => typeof id === "string" && Object.hasOwn(MATERIALS, id);
