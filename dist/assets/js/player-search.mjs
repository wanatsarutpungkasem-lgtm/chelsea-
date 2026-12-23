// Thai & English player search across the 2026/27 Premier League roster catalog.
import {premieredClubs} from './club-crests.mjs';

export const POS_LABELS = Object.freeze({
  gk: 'ผู้รักษาประตู',
  df: 'กองหลัง',
  mf: 'กองกลาง',
  fw: 'แนวรุก'
});

// Common Thai phonetic names/nicknames mapped to verified canonical English names in pl-squads.json.
const THAI_PLAYER_ALIASES = Object.freeze([
  // Chelsea (all 30)
  ['Emiliano Martinez', ['มาร์ติเนซ', 'เอมิเลียโน่ มาร์ติเนซ', 'เอมี่ มาร์ติเนซ', 'ดิบู']],
  ['Teddy Sharman-Lowe', ['ชาร์แมน โลว์', 'เท็ดดี้']],
  ['Mike Penders', ['เพนเดอร์ส', 'ไมค์ เพนเดอร์ส']],
  ['Gaga Slonina', ['สโลนิน่า', 'กาก้า สโลนิน่า']],
  ['Marco Palestra', ['ปาเลสตร้า', 'มาร์โก ปาเลสตร้า']],
  ['Wesley Fofana', ['โฟฟาน่า', 'เวสลี่ย์ โฟฟาน่า']],
  ['Maxence Lacroix', ['ลาครัวซ์', 'มักซ็องซ์ ลาครัวซ์']],
  ['Levi Colwill', ['โคลวิลล์', 'ลีวาย โคลวิลล์']],
  ['Jorrel Hato', ['ฮาโต้', 'ยอร์เรล ฮาโต้']],
  ['Reece James', ['รีซ เจมส์', 'เจมส์']],
  ['Malo Gusto', ['กุสโต้', 'มาโล กุสโต้']],
  ['Pep Chavarria', ['ชาบาร์เรีย', 'เป๊ป ชาบาร์เรีย']],
  ['Aaron Anselmino', ['อันเซลมิโน่', 'แอรอน อันเซลมิโน่']],
  ['Josh Acheampong', ['อาเชียมปง', 'จอช อาเชียมปง']],
  ['Olutayo Subuloye', ['ซูบูโลเย่']],
  ['Valentin Barco', ['บาร์โก้', 'บาเลนติน บาร์โก้']],
  ['Jordan Henderson', ['เฮนเดอร์สัน', 'จอร์แดน เฮนเดอร์สัน']],
  ['Moises Caicedo', ['ไกเซโด้', 'ไคเซโด้', 'มอยเซส ไกเซโด้', 'มอยเซส ไคเซโด้']],
  ['Reggie Watson', ['เรจจี้ วัตสัน']],
  ['Mahdi Nicoll-Jazuli', ['นิคอลล์ จาซูลี่']],
  ['Romeo Lavia', ['ลาเวีย', 'โรเมโอ ลาเวีย']],
  ['Pedro Neto', ['เนโต้', 'เปโดร เนโต้']],
  ['Joao Pedro', ['ชูเอา เปโดร', 'เจา เปโดร', 'เปโดร']],
  ['Cole Palmer', ['พาลเมอร์', 'โคล พาลเมอร์', 'พาร์เมอร์']],
  ['Jamie Gittens', ['กิตเท่นส์', 'เจมี่ กิตเท่นส์']],
  ['Morgan Rogers', ['โรเจอร์ส', 'มอร์แกน โรเจอร์ส']],
  ['Danny Welbeck', ['เวลเบ็ค', 'แดนนี่ เวลเบ็ค']],
  ['Emmanuel Emegha', ['เอเมก้า', 'เอ็มมานูเอล เอเมก้า']],
  ['Geovany Quenda', ['เควนด้า', 'จีโอวานี่ เควนด้า']],
  ['Estevao Willian', ['เอสเตเวา', 'เอสเตเบา']],
  // Stars across other Premier League clubs
  ['David Raya', ['ราย่า', 'ดาบิด ราย่า']],
  ['Kepa Arrizabalaga', ['เกป้า', 'เกปา']],
  ['William Saliba', ['ซาลิบา', 'วิลเลียม ซาลิบา']],
  ['Gabriel Magalhães', ['กาเบรียล', 'กาเบรียล มากัลเญส']],
  ['Ben White', ['เบน ไวท์']],
  ['Jurriën Timber', ['ทิมเบอร์', 'เยอร์เรียน ทิมเบอร์']],
  ['Riccardo Calafiori', ['คาลาฟิออรี่']],
  ['Martin Ødegaard', ['โอเดการ์ด', 'มาร์ติน โอเดการ์ด']],
  ['Declan Rice', ['ไรซ์', 'เดแคลน ไรซ์']],
  ['Bruno Guimarães', ['บรูโน่ กิมาไรส์', 'กิมาไรส์']],
  ['Martín Zubimendi', ['ซูบิเมนดี้']],
  ['Bukayo Saka', ['ซาก้า', 'บูกาโย่ ซาก้า']],
  ['Eberechi Eze', ['เอเซ่', 'เอเบเรชี่ เอเซ่']],
  ['Viktor Gyökeres', ['เกียวเคเรส', 'วิคตอร์ เกียวเคเรส']],
  ['Noni Madueke', ['มาดูเอเก้', 'โนนี่ มาดูเอเก้']],
  ['Kai Havertz', ['ฮาแวร์ตซ์', 'ไค ฮาแวร์ตซ์']],
  ['Alisson Becker', ['อลิสซอน', 'อลิสซง']],
  ['Virgil van Dijk', ['ฟาน ไดจ์ค', 'เฟอร์จิล ฟาน ไดจ์ค']],
  ['Jeremie Frimpong', ['ฟริมปง']],
  ['Florian Wirtz', ['เวียร์ตซ์', 'ฟลอเรียน เวียร์ตซ์']],
  ['Dominik Szoboszlai', ['โซบอสซ์ไล']],
  ['Alexis Mac Allister', ['แม็ค อัลลิสเตอร์', 'แม็คอัลลิสเตอร์']],
  ['Ryan Gravenberch', ['กราเวนเบิร์ก']],
  ['Alexander Isak', ['อิซัค', 'อเล็กซานเดอร์ อิซัค']],
  ['Cody Gakpo', ['กักโป', 'โคดี้ กักโป']],
  ['Federico Chiesa', ['เคียซ่า', 'เฟเดริโก้ เคียซ่า']],
  ['Bradley Barcola', ['บาร์โคล่า']],
  ['Hugo Ekitike', ['เอกิติเก้']],
  ['Gianluigi Donnarumma', ['ดอนนารุมม่า']],
  ['Rúben Dias', ['รูเบน ดิอาส', 'ดิอาส']],
  ['Marc Guéhi', ['เกฮี', 'มาร์ค เกฮี']],
  ['Joško Gvardiol', ['กวาร์ดิโอล']],
  ['Enzo Fernández', ['เอ็นโซ', 'เอ็นโซ่', 'เอ็นโซ เฟร์นันเดซ']],
  ['Phil Foden', ['โฟเด้น', 'ฟิล โฟเด้น']],
  ['Jérémy Doku', ['โดกู', 'เฌเรมี่ โดกู']],
  ['Rayan Cherki', ['แชร์กี้']],
  ['Mateo Kovačić', ['โควาซิช']],
  ['Erling Haaland', ['ฮาลันด์', 'เออร์ลิ่ง ฮาลันด์']],
  ['Antoine Semenyo', ['เซเมนโย่']],
  ['Bruno Fernandes', ['บรูโน่', 'บรูโน่ แฟร์นันเดส']],
  ['Mason Mount', ['เมาท์', 'เมสัน เมาท์']],
  ['Marcus Rashford', ['แรชฟอร์ด', 'มาร์คัส แรชฟอร์ด']],
  ['Matthijs de Ligt', ['เดอ ลิกต์']],
  ['Harry Maguire', ['แม็กไกวร์', 'แฮร์รี่ แม็กไกวร์']],
  ['Lisandro Martínez', ['ลิซานโดร มาร์ติเนซ', 'ลิซานโดร']],
  ['Luke Shaw', ['ลุค ชอว์']],
  ['Amad Diallo', ['อาหมัด', 'อาหมัด ดิยัลโล่']],
  ['Carlos Baleba', ['บาเลบา', 'คาร์ลอส บาเลบา']],
  ['Andrey Santos', ['อันเดรย์ ซานโตส']],
  ['Youri Tielemans', ['ตีเลอมันส์']],
  ['Matheus Cunha', ['คุนญ่า', 'มาเธอุส คุนญ่า']],
  ['Bryan Mbeumo', ['เอ็มเบอโม่', 'ไบรอัน เอ็มเบอโม่']],
  ['Benjamin Šeško', ['เชสโก้', 'เบนจามิน เชสโก้']],
  ['Joshua Zirkzee', ['เซิร์กซี']],
  ['Conor Gallagher', ['กัลลาเกอร์', 'คอเนอร์ กัลลาเกอร์']],
  ['James Maddison', ['แมดดิสัน', 'เจมส์ แมดดิสัน']],
  ['Sandro Tonali', ['โตนาลี', 'ซานโดร โตนาลี']],
  ['Xavi Simons', ['ซาวี ซิมอนส์', 'ซิมอนส์']],
  ['Mohammed Kudus', ['คูดุส', 'โมฮัมเหม็ด คูดุส']],
  ['Dejan Kulusevski', ['คูลูเซฟสกี้']],
  ['Dominic Solanke', ['โซลันกี้', 'โดมินิค โซลันกี้']],
  ['Omar Marmoush', ['มาร์มูช', 'โอมาร์ มาร์มูช']],
  ['Mykhailo Mudryk', ['มูดริค', 'มิไคโล มูดริค']],
  ['Micky van de Ven', ['ฟาน เดอ เฟ่น']],
  ['Pedro Porro', ['เปโดร ปอร์โร่', 'ปอร์โร่']],
  ['Andy Robertson', ['โรเบิร์ตสัน', 'แอนดี้ โรเบิร์ตสัน']],
  ['Nicolas Jackson', ['แจ็คสัน', 'นิโคลัส แจ็คสัน']],
  ['Alejandro Garnacho', ['การ์นาโช่', 'อเลฮานโดร การ์นาโช่']],
  ['Tammy Abraham', ['แทมมี่ อับราฮัม', 'อับราฮัม']],
  ['Leon Goretzka', ['โกเร็ตซ์ก้า']],
  ['John McGinn', ['แม็คกินน์']],
  ['Jordan Pickford', ['พิคฟอร์ด', 'จอร์แดน พิคฟอร์ด']],
  ['Kiernan Dewsbury-Hall', ['ดิวส์บิวรี่-ฮอลล์']],
  ['Kaoru Mitoma', ['มิโตมะ', 'คาโอรุ มิโตมะ']],
  ['Adam Wharton', ['วอร์ตัน', 'อดัม วอร์ตัน']],
  ['Jean-Philippe Mateta', ['มาเตต้า']],
  ['Eddie Nketiah', ['เอ็นเคเทียห์']],
  ['Nick Pope', ['นิค โป๊ป']],
  ['Anthony Elanga', ['เอลังก้า']],
  ['Harvey Barnes', ['ฮาร์วีย์ บาร์นส์']],
  ['Morgan Gibbs-White', ['กิ๊บส์-ไวท์', 'มอร์แกน กิ๊บส์-ไวท์']],
  ['Callum Hudson-Odoi', ['ฮัดสัน-โอดอย', 'โอดอย']],
  ['Chris Wood', ['คริส วู้ด']],
  ['Granit Xhaka', ['ชาก้า', 'กรานิต ชาก้า']],
  ['Alex Iwobi', ['อิโวบี']],
  ['Emile Smith Rowe', ['สมิธ โรว์']],
  ['Dominic Calvert-Lewin', ['คัลเวิร์ต-เลวิน']],
  ['Justin Kluivert', ['ไคลเวิร์ต']],
  ['Evanilson', ['เอวานิลสัน']]
]);

const ALIAS_MAP = new Map(THAI_PLAYER_ALIASES);
const CLUB_BY_SLUG = new Map(premieredClubs.map(c => [c.slug, c]));

export function normalizePlayerText(value = '') {
  return String(value)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[ø]/g, 'o')
    .replace(/[đ]/g, 'd')
    .replace(/[ł]/g, 'l')
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function cleanPlayerQuery(raw = '') {
  return String(raw)
    .replace(/(?:อยู่ทีมไหน|เล่นทีมไหน|อยู่สโมสรไหน|เล่นตำแหน่งอะไร|ตำแหน่งอะไร|ใส่เบอร์อะไร|เบอร์อะไร|เสื้อเบอร์อะไร|อายุเท่าไหร่|ข้อมูลนักเตะ|ประวัตินักเตะ|นักเตะ|ผู้เล่น|ใครคือ|คือใคร|รู้จัก|ถามเรื่อง|ของ|ครับ|ค่ะ|หน่อย|ไหม|มั้ย|\?)/giu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function thaiNameFor(englishName) {
  const list = ALIAS_MAP.get(englishName);
  return list?.[0] || null;
}

export function playerInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '–';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function searchPlayers(catalog, rawQuery, limit = 12) {
  const cleaned = cleanPlayerQuery(rawQuery);
  const q = normalizePlayerText(cleaned);
  if (!q || q.length < 2 || !catalog?.clubs) return [];

  const qCompact = q.replace(/\s+/g, '');
  const results = [];

  for (const [slug, clubData] of Object.entries(catalog.clubs)) {
    const club = CLUB_BY_SLUG.get(slug);
    if (!club || !Array.isArray(clubData.players)) continue;
    for (const player of clubData.players) {
      const enNorm = normalizePlayerText(player.name);
      const enCompact = enNorm.replace(/\s+/g, '');
      const aliases = ALIAS_MAP.get(player.name) || [];
      const aliasNorms = aliases.map(normalizePlayerText);

      let score = 0;
      if (enNorm === q || enCompact === qCompact || aliasNorms.includes(q)) {
        score = 100;
      } else if (
        enNorm.split(' ').some(token => token === q) ||
        aliasNorms.some(a => a.replace(/\s+/g, '') === qCompact)
      ) {
        score = 90;
      } else if (enNorm.includes(q) || enCompact.includes(qCompact)) {
        score = 75;
      } else if (aliasNorms.some(a => a.includes(q) || a.replace(/\s+/g, '').includes(qCompact) || (a.length >= 3 && qCompact.includes(a.replace(/\s+/g, ''))))) {
        score = 70;
      }

      if (score > 0) {
        results.push({
          ...player,
          thaiName: aliases[0] || null,
          posLabel: POS_LABELS[player.pos] || player.pos,
          club,
          manager: clubData.manager,
          squadPage: clubData.squadPage || null,
          officialUrl: clubData.officialUrl || null,
          score: score + (slug === 'chelsea' ? 2 : 0)
        });
      }
    }
  }

  return results
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit);
}

let sharedCatalogPromise = null;
export function loadSquadCatalog() {
  if (!sharedCatalogPromise) {
    sharedCatalogPromise = fetch('data/pl-squads.json', { credentials: 'omit' })
      .then(r => {
        if (!r.ok) throw new Error('โหลดข้อมูลชุดนักเตะไม่สำเร็จครับ');
        return r.json();
      })
      .catch(err => {
        sharedCatalogPromise = null;
        throw err;
      });
  }
  return sharedCatalogPromise;
}
