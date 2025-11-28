import { parseStringPromise } from "xml2js";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { gunzipSync } from "zlib";

interface Kanji {
  id: string;
  character: string;
  grade: number | null;
  strokeCount: number;
  readings: {
    on: string[];
    kun: string[];
  };
  meanings: string[];
  jlpt: number | null;
}

async function parseKanjidic() {
  const inputPath = "data/raw/kanjidic2.xml.gz";

  if (!existsSync(inputPath)) {
    console.error(`Error: ${inputPath} not found.`);
    console.log("Download it first:");
    console.log('  curl -o data/raw/kanjidic2.xml.gz "http://www.edrdg.org/kanjidic/kanjidic2.xml.gz"');
    process.exit(1);
  }

  console.log("Reading KANJIDIC2...");
  const gzipped = readFileSync(inputPath);
  const xml = gunzipSync(gzipped).toString("utf-8");

  console.log("Parsing XML...");
  const result = await parseStringPromise(xml);
  const characters = result.kanjidic2.character;

  const kanjiList: Kanji[] = [];

  for (const char of characters) {
    const literal = char.literal[0];
    const misc = char.misc?.[0] || {};
    const rmgroup = char.reading_meaning?.[0]?.rmgroup?.[0];

    const grade = misc.grade?.[0] ? parseInt(misc.grade[0]) : null;
    const jlpt = misc.jlpt?.[0] ? parseInt(misc.jlpt[0]) : null;

    // 教育漢字・常用漢字のみ（grade 1-8, または jlpt あり）
    if (!grade && !jlpt) continue;

    const readings = rmgroup?.reading || [];
    const meanings = rmgroup?.meaning?.filter(
      (m: any) => typeof m === "string"
    ) || [];

    const codePoint = literal.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0');

    kanjiList.push({
      id: `U+${codePoint}`,
      character: literal,
      grade,
      strokeCount: parseInt(misc.stroke_count?.[0] || "0"),
      readings: {
        on: readings
          .filter((r: any) => r.$?.r_type === "ja_on")
          .map((r: any) => r._),
        kun: readings
          .filter((r: any) => r.$?.r_type === "ja_kun")
          .map((r: any) => r._),
      },
      meanings,
      jlpt,
    });
  }

  // 学年順にソート
  kanjiList.sort((a, b) => (a.grade || 99) - (b.grade || 99));

  writeFileSync(
    "src/data/kanji.json",
    JSON.stringify(kanjiList, null, 2)
  );

  // 統計情報
  const gradeStats: Record<number, number> = {};
  for (const k of kanjiList) {
    if (k.grade) {
      gradeStats[k.grade] = (gradeStats[k.grade] || 0) + 1;
    }
  }

  console.log(`\nParsed ${kanjiList.length} kanji`);
  console.log("\nBy grade:");
  const entries = Object.entries(gradeStats).sort((a, b) => Number(a[0]) - Number(b[0]));
  for (const [grade, count] of entries) {
    const g = Number(grade);
    const label = g <= 6 ? `小${grade}` : g === 8 ? "中学" : `grade${grade}`;
    console.log(`  ${label}: ${count}字`);
  }
  console.log(`\nOutput: src/data/kanji.json`);
}

parseKanjidic().catch(console.error);
