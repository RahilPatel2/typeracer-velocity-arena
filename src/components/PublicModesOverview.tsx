import React from 'react';
import {
  Timer,
  FileText,
  Flag,
  Zap,
  Crosshair,
  Bot,
  Users,
  BookOpen,
} from 'lucide-react';

const PUBLIC_MODES = [
  {
    icon: Timer,
    title: 'Typing Speed Calculator',
    description:
      'Measure gross and net words per minute, accuracy percentage, and consistency using timed tests from 15 seconds to custom durations.',
  },
  {
    icon: FileText,
    title: 'Paragraph Typing Test & Practice',
    description:
      'Practice clean, bracket-free paragraphs ranging from one to ten logical lines across Easy, Medium, and Hard difficulty tiers.',
  },
  {
    icon: Flag,
    title: 'Paragraph Racing',
    description:
      'Turn every accurate keystroke into track momentum while racing full passages against your personal best ghost pace.',
  },
  {
    icon: Zap,
    title: 'Single Word Typing & Racing',
    description:
      'Train rapid word recognition with exact three-to-seven-letter and mixed word pools, instant word swaps, and competitive sprint lanes.',
  },
  {
    icon: Crosshair,
    title: 'Letter Reflex & Letter Racing',
    description:
      'Sharpen keyboard reaction time by responding to single letters within 0.5 to 5 second intervals while tracking letters per minute.',
  },
  {
    icon: Bot,
    title: 'AI Bot Racing',
    description:
      'Compete against one to seven distinct AI bot personalities calibrated across Beginner, Easy, Medium, Hard, and Expert speed tiers.',
  },
  {
    icon: Users,
    title: 'Private Rooms',
    description:
      'Create invite-only racing rooms with six-character codes, synchronized shared text sequences, and live lobby readiness controls.',
  },
  {
    icon: BookOpen,
    title: 'DSA Typing Practice',
    description:
      'Improve typing speed while learning over a thousand plain-English Data Structures and Algorithms definitions with non-repeating selection.',
  },
];

const PublicModesOverviewComponent: React.FC = () => {
  return (
    <section
      aria-labelledby="modes-overview-heading"
      className="panel rounded-3xl p-6 sm:p-8 space-y-6"
    >
      <div className="max-w-3xl space-y-2">
        <div className="text-[10px] font-mono-telemetry uppercase tracking-[0.2em] text-[#00e5ff]">
          Free Online Typing Speed Test &amp; Racing Game
        </div>
        <h2
          id="modes-overview-heading"
          className="font-display text-xl sm:text-2xl font-bold text-white"
        >
          Built to Improve Typing Speed, Accuracy, and DSA Fluency
        </h2>
        <p className="text-xs sm:text-sm leading-relaxed text-zinc-400">
          TypeRacer: Velocity Arena combines a responsive words per minute test with competitive
          racing mechanics. Practice structured paragraph typing, rapid single word drills, letter
          reaction training, and plain-English computer science definitions to build steady speed
          without sacrificing precision.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PUBLIC_MODES.map(({ icon: Icon, title, description }) => (
          <article
            key={title}
            className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 space-y-2"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00e5ff]/12 text-[#00e5ff]">
              <Icon className="h-4 w-4" />
            </div>
            <h3 className="font-display text-sm font-semibold text-white">{title}</h3>
            <p className="text-xs leading-relaxed text-zinc-400">{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
};

export const PublicModesOverview = React.memo(PublicModesOverviewComponent);
