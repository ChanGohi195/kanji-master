import { parseStringPromise } from "xml2js";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { gunzipSync } from "zlib";

interface StrokeData {
  character: string;
  strokes: string[];
}

function extractPaths(element: any, strokes: string[]) {
  if (element.path) {
    for (const path of element.path) {
      if (path.$ && path.$.d) {
        strokes.push(path.$.d);
      }
    }
  }
  if (element.g) {
    for (const g of element.g) {
      extractPaths(g, strokes);
    }
  }
}

async function parseKanjiVG() {
  const inputPath = "data/raw/kanjivg.xml.gz";

  if (!existsSync(inputPath)) {
    console.error(`Error: ${inputPath} not found.`);
    console.log("Download it first:");
    console.log('  curl -L -o data/raw/kanjivg.xml.gz "https://github.com/KanjiVG/kanjivg/releases/latest/download/kanjivg.xml.gz"');
    process.exit(1);
  }

  console.log("Reading KanjiVG...");
  const gzipped = readFileSync(inputPath);
  const xml = gunzipSync(gzipped).toString("utf-8");

  console.log("Parsing XML...");
  const result = await parseStringPromise(xml);
  const kanjiElements = result.kanjivg.kanji || [];

  const strokeMap: Record<string, StrokeData> = {};

  for (const kanji of kanjiElements) {
    if (!kanji.$ || !kanji.$.id) continue;

    const id = kanji.$.id; // "kvg:kanji_05c71"
    const match = id.match(/kanji_([0-9a-f]+)/i);
    if (!match) continue;

    const codePoint = parseInt(match[1], 16);
    if (isNaN(codePoint)) continue;

    const character = String.fromCodePoint(codePoint);

    // パスを抽出
    const strokes: string[] = [];
    if (kanji.g) {
      for (const g of kanji.g) {
        extractPaths(g, strokes);
      }
    }

    if (strokes.length > 0) {
      strokeMap[character] = {
        character,
        strokes,
      };
    }
  }

  writeFileSync(
    "src/data/strokes.json",
    JSON.stringify(strokeMap, null, 2)
  );

  console.log(`\nParsed ${Object.keys(strokeMap).length} kanji strokes`);
  console.log(`Output: src/data/strokes.json`);
}

parseKanjiVG().catch(console.error);
