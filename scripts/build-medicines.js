const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const INPUT_PATH = path.join(ROOT, 'raw-medicines.csv');
const EXISTING_PATH = path.join(ROOT, 'medicines-in.json');
const OUTPUT_PATH = path.join(ROOT, 'medicines-in.json');

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function inferDefaults(name, composition = '', category = '') {
  const text = `${name} ${composition} ${category}`.toLowerCase();

  if (text.includes('sunscreen') || text.includes('spf')) {
    return {
      dosage: 'Apply Every Morning (Sunscreen)',
      duration: '30 Days',
      instr: 'Two-finger rule, 20 mins before sun'
    };
  }
  if (text.includes('shampoo')) {
    return {
      dosage: '1 - 0 - 0',
      duration: '30 Days',
      instr: 'Leave 5 mins, rinse (2-3x/wk)'
    };
  }
  if (text.includes('isotretinoin') || text.includes('adapalene') || text.includes('tretinoin')) {
    return {
      dosage: '0 - 0 - 1',
      duration: '30 Days',
      instr: 'Night only'
    };
  }
  if (text.includes('gel') || text.includes('cream') || text.includes('ointment') || text.includes('lotion')) {
    return {
      dosage: 'Apply Twice Daily (AM & PM)',
      duration: '15 Days',
      instr: 'Thin layer on affected area'
    };
  }
  if (text.includes('azithromycin') || text.includes('pantoprazole') || text.includes('rabeprazole') || text.includes('omeprazole')) {
    return {
      dosage: '1 - 0 - 0',
      duration: '5 Days',
      instr: 'Before breakfast'
    };
  }
  if (text.includes('levocetirizine') || text.includes('cetirizine') || text.includes('hydroxyzine')) {
    return {
      dosage: '0 - 0 - 1',
      duration: '7 Days',
      instr: 'At bedtime'
    };
  }
  return {
    dosage: '1 - 0 - 1',
    duration: '15 Days',
    instr: 'After food'
  };
}

function loadRawRecords(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8').trim();
  if (!raw) return [];

  if (filePath.endsWith('.json')) {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  }

  const lines = raw.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (keys) => headers.findIndex((h) => keys.includes(h));

  const iName = idx(['name', 'brand_name', 'medicine', 'drug_name', 'product_name']);
  const iComp = idx(['composition', 'salt', 'generic', 'active_ingredient']);
  const iCat = idx(['category', 'type', 'form', 'dosage_form']);
  const iDosage = idx(['dosage']);
  const iDuration = idx(['duration']);
  const iInstr = idx(['instr', 'instructions', 'directions']);

  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const brand = iName >= 0 ? cols[iName] : '';
    const comp = iComp >= 0 ? cols[iComp] : '';
    const cat = iCat >= 0 ? cols[iCat] : '';
    const defaults = inferDefaults(brand, comp, cat);

    const formattedName = comp && !brand.toLowerCase().includes(comp.toLowerCase())
      ? `${brand} (${comp})`
      : brand;

    return {
      name: formattedName.trim(),
      dosage: (iDosage >= 0 && cols[iDosage]) || defaults.dosage,
      duration: (iDuration >= 0 && cols[iDuration]) || defaults.duration,
      instr: (iInstr >= 0 && cols[iInstr]) || defaults.instr
    };
  });
}

function main() {
  const argFile = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : INPUT_PATH;

  let existing = [];
  if (fs.existsSync(EXISTING_PATH)) {
    try {
      const cur = JSON.parse(fs.readFileSync(EXISTING_PATH, 'utf8'));
      if (Array.isArray(cur)) existing = cur;
    } catch {
      existing = [];
    }
  }

  const incoming = loadRawRecords(argFile);
  const map = new Map();

  for (const item of [...existing, ...incoming]) {
    const name = String(item?.name || '').replace(/\s+/g, ' ').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        name,
        dosage: String(item.dosage || '1 - 0 - 1').trim(),
        duration: String(item.duration || '15 Days').trim(),
        instr: String(item.instr || 'After food').trim()
      });
    }
  }

  const finalList = Array.from(map.values());
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(finalList, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${finalList.length} medicines to ${OUTPUT_PATH}`);
}

main();