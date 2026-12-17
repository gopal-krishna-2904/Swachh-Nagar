import { AiRecommendation, AiRoadmap, Complaint, Language } from '../types/civic';
import { CIVIC_CATEGORIES } from '../data/seedComplaints';

export async function askCivicAssistant(
  message: string,
  history: Array<{ role: 'user' | 'model'; text: string }>,
  language: Language
): Promise<{ reply: string; source: 'gemini' | 'fallback'; notice?: string }> {
  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, language }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gemini service unavailable');
    }
    return { reply: data.reply, source: 'gemini' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Offline fallback';
    const fallbackReply = buildLocalChatFallback(message, language);
    return {
      reply: fallbackReply,
      source: 'fallback',
      notice: msg,
    };
  }
}

function buildLocalChatFallback(message: string, language: Language): string {
  const lower = message.toLowerCase();
  if (language === 'kn') {
    return [
      'ಸ್ವಚ್ಛ ನಗರ ಸಹಾಯಕ (ಸ್ಥಳೀಯ ಮಾರ್ಗದರ್ಶಿ):',
      '• ಕರ್ನಾಟಕದ ಪ್ರಮುಖ ನಗರಗಳು (ಬೆಂಗಳೂರು, ಶಿವಮೊಗ್ಗ, ಭದ್ರಾವತಿ, ಮೈಸೂರು, ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ, ಮಂಗಳೂರು) ಮತ್ತು ಗ್ರಾಮ ಪಂಚಾಯತಿಗಳಲ್ಲಿ ದೂರು ದಾಖಲಿಸಬಹುದು.',
      '• ಹೊಸ ದೂರು ದಾಖಲಿಸಲು "ದೂರು ನೀಡಿ" ಪುಟಕ್ಕೆ ಹೋಗಿ, ಹಾಟ್‌ಸ್ಪಾಟ್ ಆಯ್ಕೆ ಮಾಡಿ ಮತ್ತು ಕನಿಷ್ಠ 200 ಅಕ್ಷರಗಳ ವಿವರಣೆ ಸೇರಿಸಿ.',
    ].join('\n');
  }
  if (lower.includes('village') || lower.includes('panchayat') || lower.includes('hotspot')) {
    return [
      '**Karnataka Cities, Villages & Major Hotspots Covered:**',
      '- **Cities:** Bengaluru (Silk Board, KR Market, Indiranagar), Shivamogga (Gopala Gowda, Durgigudi), Bhadravati (Paper Town, B.H. Road), Mysuru, Hubballi-Dharwad, Mangaluru, Belagavi, Kalaburagi.',
      '- **Villages:** Holehonnur Village (Bhadra Bridge Rd), Singanamane Village (Milk Dairy Cross), Gajanur Village (Tunga Dam Rd), Hesaraghatta Village (Lake Bund), Suttur Village, Shirali Village.',
      '- Use the **Key Problem Hotspots** bar on Explore or Report Issue to snap directly to high-incident junctions.',
    ].join('\n');
  }
  if (lower.includes('who is fixing') || lower.includes('eta') || lower.includes('sla')) {
    return [
      '**Municipal Dispatch & Target SLAs:**',
      '- **Water Leakage / Supply:** 12 hours (Water Supply & Pipeline Board)',
      '- **Garbage / Waste:** 18 hours (Solid Waste Management)',
      '- **Streetlight / Drainage:** 24 hours (BESCOM Cell / Stormwater Dept)',
      '- **Pothole / Road Damage:** 48 hours (PWD Roads & Infrastructure)',
      'Every update is stamped with the Municipal Committee authorization seal and officer remark.',
    ].join('\n');
  }
  if (lower.includes('why does this happen') || lower.includes('why')) {
    return [
      '**Common Root Causes at High-Traffic Karnataka Hotspots:**',
      '- Heavy monsoon runoff combined with blocked roadside silt traps accelerates edge tarmac erosion and waterlogging.',
      '- Peak market & bus-junction footfall strains secondary waste bins and footpath utility slabs.',
      '- Once verified, the assigned department deploys preventive drainage clearing or hot-mix resurfacing.',
    ].join('\n');
  }
  if (lower.includes('water') || lower.includes('leak') || lower.includes('pipe')) {
    return [
      'For **Water Leakage / Supply** issues:',
      '- Select the **Water Leakage / Supply** category on the Report page and check **Urgent** if clean water is actively wasting.',
      '- Municipal SLA for pipeline valve repairs is **12 hours** under the Water Supply & Pipeline Board.',
      '- You can track live officer remarks using your generated `SN-2026-XXXX` ID.',
    ].join('\n');
  }
  if (lower.includes('escalat') || lower.includes('draft') || lower.includes('follow-up') || lower.includes('letter')) {
    return [
      '**Municipal Committee Follow-Up Note:**',
      '- **Subject:** Priority Follow-Up on Civic Ticket (Ward / Village Hotspot)',
      '- **Summary:** Citizens at this location face daily safety and sanitation disruption. Photographic evidence and GPS pin are attached on Swachh Nagar.',
      '- **Action Requested:** Kindly dispatch the assigned department crew within SLA and upload the verified After-Resolution photograph.',
    ].join('\n');
  }
  return [
    'Here is how Swachh Nagar routes your civic request:',
    '- **Report (`/report`):** Pick any Karnataka city or village, tap a key problem hotspot or drop a GPS pin, attach a compressed photo, and write at least 200 characters.',
    '- **Problem Pop-Up:** Click any card or map pin to open its red pop-up viewer with the actual field photo and interactive chatbot.',
    '- **Track (`/track`):** Enter an ID such as `SN-2026-1041` to inspect audit logs and the Before/After resolution slider.',
  ].join('\n');
}

export async function searchWithAi(
  query: string,
  complaints: Complaint[]
): Promise<{
  results: Array<{ complaintId: string; relevanceNote: string }>;
  source: 'gemini' | 'fallback';
}> {
  try {
    const res = await fetch('/api/ai/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'AI search unavailable');
    return { results: data.suggestions || [], source: 'gemini' };
  } catch {
    const q = query.toLowerCase();
    const matched = complaints
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .map((c) => ({
        complaintId: c.id,
        relevanceNote: `Matches ${c.city} · ${c.ward} (${c.status.replace('_', ' ')})`,
      }));
    return { results: matched, source: 'fallback' };
  }
}

export async function generateCivicRoadmap(params: {
  topic: string;
  city?: string;
  category?: string;
  complaintId?: string;
}): Promise<{ roadmap: AiRoadmap; notice?: string }> {
  try {
    const res = await fetch('/api/ai/roadmap', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'AI roadmap unavailable');
    return { roadmap: data.roadmap as AiRoadmap };
  } catch (err) {
    const catMeta =
      CIVIC_CATEGORIES.find((c) => c.id === params.category) || CIVIC_CATEGORIES[0];
    const notice = err instanceof Error ? err.message : undefined;
    return {
      notice,
      roadmap: {
        complaintId: params.complaintId,
        topic: params.topic,
        matchConfidence: 91,
        estimatedTotalDays: Math.max(2, Math.ceil(catMeta.slaHours / 12)),
        priorityTier: 'High Civic Impact',
        rationale: `Standardized municipal SLA workflow for ${catMeta.labelEn} in ${params.city || 'Karnataka Municipality'}.`,
        source: 'fallback',
        steps: [
          {
            phase: 'Phase 1',
            title: 'Geo-Verification & Ward Triage',
            department: 'Municipal Central Command',
            estimatedDays: 1,
            summary: 'Validate coordinates against ward boundaries and check duplicate reports within 50m.',
            subtasks: [
              {
                id: 'st-1',
                title: 'Confirm exact pin coordinates and photo clarity',
                completed: true,
                owner: 'Ward Intake Desk',
              },
              {
                id: 'st-2',
                title: `Route ticket to ${catMeta.department}`,
                completed: true,
                owner: 'Super Admin',
              },
            ],
          },
          {
            phase: 'Phase 2',
            title: 'Field Crew Inspection & Material Allocation',
            department: catMeta.department,
            estimatedDays: 1,
            summary: 'Junior Engineer evaluates site safety perimeter and schedules equipment dispatch.',
            subtasks: [
              {
                id: 'st-3',
                title: 'Conduct physical ward inspection & safety barricading',
                completed: false,
                owner: 'Sub-Officer',
              },
              {
                id: 'st-4',
                title: 'Approve repair crew & material manifest',
                completed: false,
                owner: 'Department Head',
              },
            ],
          },
          {
            phase: 'Phase 3',
            title: 'On-Site Execution & Quality Check',
            department: catMeta.department,
            estimatedDays: Math.max(1, Math.round(catMeta.slaHours / 24)),
            summary: 'Complete primary civic remediation and clear adjacent debris or obstructions.',
            subtasks: [
              {
                id: 'st-5',
                title: 'Execute municipal remediation work on site',
                completed: false,
                owner: 'Field Engineering Crew',
              },
              {
                id: 'st-6',
                title: 'Capture geo-tagged post-resolution photo proof',
                completed: false,
                owner: 'Sub-Officer',
              },
            ],
          },
          {
            phase: 'Phase 4',
            title: 'After-Photo Verification & Citizen Closure',
            department: 'Municipal Quality Audit',
            estimatedDays: 1,
            summary: 'Publish Before/After proof slider and log final closure in audit trail.',
            subtasks: [
              {
                id: 'st-7',
                title: 'Publish resolution proof and notify reporting citizen',
                completed: false,
                owner: 'Municipal Admin',
              },
            ],
          },
        ],
      },
    };
  }
}

export async function fetchAiRecommendations(
  city: string,
  focusCategory: string,
  complaints: Complaint[]
): Promise<{ items: AiRecommendation[]; source: 'gemini' | 'fallback' }> {
  try {
    const res = await fetch('/api/ai/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ city, focusCategory }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Recommendations unavailable');
    return { items: data.recommendations || [], source: 'gemini' };
  } catch {
    const filtered = complaints
      .filter((c) => city === 'all' || c.city === city)
      .filter((c) => focusCategory === 'all' || c.category === focusCategory)
      .slice()
      .sort((a, b) => Number(b.isUrgent) * 30 + b.upvotes - (Number(a.isUrgent) * 30 + a.upvotes))
      .slice(0, 3);

    return {
      source: 'fallback',
      items: filtered.map((c, idx) => ({
        complaintId: c.id,
        matchScore: Math.max(76, Math.min(98, 96 - idx * 6 - (c.status === 'resolved' ? 8 : 0))),
        reason: c.isUrgent
          ? `Urgent safety priority in ${c.ward} with ${c.upvotes} citizen upvotes.`
          : `High neighborhood traction (${c.upvotes} upvotes) in ${c.city}.`,
        urgencySignal: c.isUrgent ? 'Immediate SLA' : 'Standard Ward Queue',
      })),
    };
  }
}
