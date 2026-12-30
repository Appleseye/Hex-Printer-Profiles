# Hex Printer Profiles

A static, versioned library of filament printer build volumes for [Hex Studio](https://appleseye.github.io/Hex-Studio-Web/). The initial release covers 461 named models and 471 profiles, including different machine modes. These are slicer-derived dimensions. They have been checked computationally, without physical test prints on each machine.

## Use the data

1. Fetch the [v1 search index](https://appleseye.github.io/Hex-Printer-Profiles/v1/index.json) when someone opens the printer picker. Each row is `[id, name, version]`.
2. Load only the chosen `v1/printers/{id}.{version}.json`, for example the [A1](https://appleseye.github.io/Hex-Printer-Profiles/v1/printers/bambu-lab-a1.9f804048d2a90bba.json). The version is the first 16 hex digits of a SHA-256 of the geometry record. Keep previous files available for cached indexes.
3. Center the entire packed object on the slicer's bed. Allow additional space on each edge for adhesion features and setup. Check the sliced result with the actual tool, plate and calibration settings.

All coordinates and sizes are in millimeters. `x,y` describe the bounding box of the slicer footprint. `z` is the lowest listed positive build height across tools and matching nozzle variants. `bed` is the footprint polygon, `limits` are additional reach polygons, and `excluded` contains rectangles [left, bottom, right, top]. Where supplied, wrapping and color exclusions are reserved conservatively. A missing exclusion is treated as unlisted. The common centered `area` is the largest rectangle on a 0.01 mm grid inside the supported boundaries and outside the listed keep-outs. This can sacrifice space on round and asymmetrical beds.

These files describe static placement. A slicer can add brims, skirts, purge lines, towers and other paths or move the imported geometry. The records do not model head clearance in sequential printing, firmware modifications, aftermarket clips or individual setup. No slicer commands or executable profiles are distributed.

## Reproduce or extend

[Source mapping and omissions](v1/sources.json) lists the pinned upstream revision, contributing profile paths for each ID and every omitted model with its reason. The importer resolves machine inheritance per vendor and groups equivalent profiles. Different XY configurations are identified by size. Generic templates, unsupported polygons and axes beyond the current 100–1000 mm range are skipped. This is a maintained subset of FFF profiles, with no guarantee of universal coverage.

With Node.js 24 and Git, run from this directory

```sh
git clone --filter=blob:none --sparse https://github.com/OrcaSlicer/OrcaSlicer.git ../OrcaSlicer
git -C ../OrcaSlicer sparse-checkout set resources/profiles
git -C ../OrcaSlicer checkout 11cb6eadf87bcb91b16ac900852883ac2bd13bd0
node generate.mjs ../OrcaSlicer
node test.mjs
```

When updating the pinned revision in `source.mjs`, review the changed profiles and omissions before publishing. Include a regression test when adding a new geometry convention. Keep the previous versioned JSON files.

The numerical data comes from [OrcaSlicer's machine profiles](https://github.com/OrcaSlicer/OrcaSlicer/tree/11cb6eadf87bcb91b16ac900852883ac2bd13bd0/resources/profiles), maintained by OrcaSlicer contributors and printer vendors. This repository contains the extraction code and derived geometry. Distributed under the [GNU Affero General Public License v3](LICENSE).
