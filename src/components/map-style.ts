import type { FillExtrusionLayerSpecification, StyleSpecification, TransformStyleFunction } from "maplibre-gl";

export const mapStyle = "https://tiles.openfreemap.org/styles/dark";
export const buildingLayer = "building-3d";

export const matteStyle: TransformStyleFunction = (_previous, style): StyleSpecification => {
  const layers = style.layers.map(layer => {
    if (layer.type === "background") {
      return { ...layer, paint: { ...layer.paint, "background-color": "#191919" } };
    }
    if (layer.type === "fill") {
      if (layer.id === "landcover_wood") {
        const paint = { ...layer.paint, "fill-color": "#232323" };
        delete paint["fill-pattern"];
        return { ...layer, paint };
      }
      const color = layer.id === "water" ? "#101010"
        : layer.id === "building" ? "#353535"
        : layer.id === "landuse_park" ? "#242424" : undefined;
      if (color) return { ...layer, paint: { ...layer.paint, "fill-color": color,
        ...(layer.id === "building" ? { "fill-outline-color": "#292929" } : {}) } };
    }
    if (layer.type === "line") {
      const color = layer.id === "waterway" ? "#101010"
        : layer.id.includes("casing") && layer.id.startsWith("highway_") ? "#333333"
        : layer.id.startsWith("highway_motorway") ? "#696969"
        : layer.id.startsWith("highway_major") ? "#555555"
        : layer.id === "highway_minor" ? "#404040"
        : layer.id === "highway_path" ? "#353535" : undefined;
      if (color) return { ...layer, paint: { ...layer.paint, "line-color": color } };
    }
    if (layer.type === "symbol" && layer.layout?.["text-field"]) {
      return { ...layer, paint: { ...layer.paint, "text-color": layer.id === "water_name" ? "#858585" : "#b0b0b0",
        "text-halo-color": "#191919" } };
    }
    return layer;
  });
  if (!layers.some(layer => layer.id === buildingLayer)) {
    const buildings: FillExtrusionLayerSpecification = {
      id: buildingLayer, type: "fill-extrusion", source: "openmaptiles", "source-layer": "building", minzoom: 14,
      filter: ["!", ["has", "hide_3d"]], layout: { visibility: "none" },
      paint: {
        "fill-extrusion-color": "#494949",
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 0],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.8,
      },
    };
    const labels = layers.findIndex(layer => layer.id === "highway_name_other");
    layers.splice(labels < 0 ? layers.length : labels, 0, buildings);
  }
  return { ...style, layers };
};
