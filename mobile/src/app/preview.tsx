import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { JobShare } from '@/components/JobShare';
import { Choices } from '@/components/Choices';
import { JobCard, CategoryIcon } from '@/components/Jobs';
import { ServiceCard, Cover, type Listing } from '@/components/ServiceCard';
import { Art, Progress, Reveal } from '@/components/Visuals';
import { Button, Copy, Page, shared, Tap } from '@/components/ui';
import { type Job, money } from '@/marketplace/catalog';
import { color, radius, space } from '@/theme';

const work = [
  [
    'Painting',
    'Paint a courtyard wall',
    'Sea Point',
    850,
    'The wall is 4 m wide. I have the paint and need help preparing the surface and applying two coats.',
  ],
  [
    'Logo Design',
    'Design a bakery logo',
    'Remote',
    1200,
    'Create a wordmark for a small neighbourhood bakery, with a version for kraft paper bags.',
  ],
  [
    'Moving & Hauling',
    'Move two bookshelves',
    'Woodstock',
    480,
    'Collect two wooden shelves and deliver them to a ground floor flat in Observatory.',
  ],
  [
    'Gardening & Landscaping',
    'Tidy up a pocket garden',
    'Gardens',
    350,
    'Trim the hedge and clear the flower beds before the weekend.',
  ],
] as const;
const services: Listing[] = [
  {
    id: 'design',
    user_id: '1',
    title: 'Custom illustrated portraits',
    category: 'Logo Design',
    description: 'A digital portrait based on your favourite photo, delivered as a print-ready file.',
    price: 450,
    service_type: 'digital',
    delivery_time: 3,
    rating: 4.9,
    total_orders: 21,
    images: [],
  },
  {
    id: 'clean',
    user_id: '2',
    title: 'A deep clean for your kitchen',
    category: 'Cleaning Services',
    description: 'A two-hour visit, including the stove, counters and sink. Cleaning supplies included.',
    price: 320,
    service_type: 'physical',
    delivery_time: 1,
    rating: 4.8,
    total_orders: 15,
    images: [],
  },
];
const modes = ['Jobs', 'Services', 'Saved'] as const;

// Local only. No session, listing IDs, payment methods or persistent favourites are used.
export default function Preview() {
  const params = useLocalSearchParams<{ mode?: string; job?: string }>();
  const [mode, setMode] = useState<(typeof modes)[number]>(params.mode === 'Services' ? 'Services' : 'Jobs');
  const [saved, setSaved] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [now] = useState(() => Date.now());
  const jobs = work.map(([category, title, location, budget, description], i): Job => ({
    id: 'sample' + i,
    category,
    title,
    location,
    budget,
    description,
    job_type: location === 'Remote' ? 'digital' : 'physical',
    created_at: new Date(now - (i + 1) * 540000).toISOString(),
    deadline: new Date(now + 604800000).toISOString(),
    client_id: 'sample',
    worker_id: null,
    status: 'open',
    funding_status: 'reserved',
    images: [],
  }));
  const [chosen, choose] = useState<Job | Listing | undefined>(() => jobs.find((j) => j.id === params.job));
  const reset = () => {
    choose(undefined);
    setStep(0);
  };
  const service = chosen && 'price' in chosen;
  const price = chosen ? ('price' in chosen ? chosen.price : chosen.budget) : 0;
  return (
    <Page detail>
      <View style={shared.row}>
        <Copy variant="title">Sample market</Copy>
        <Copy
          variant="caption"
          style={{ backgroundColor: color.gold, padding: 9, borderRadius: radius.pill }}
        >
          PREVIEW
        </Copy>
      </View>
      <Copy muted variant="small">
        Try the flow with fictional listings. No money moves and no requests are sent.
      </Copy>
      {chosen ? (
        <Reveal key={step} style={shared.group}>
          <Progress label="Preview steps" value={(step + 1) / 3} />
          {step === 2 ? (
            <>
              <Art name="complete" width={180} />
              <Copy variant="heading">
                {service ? 'Booking preview complete' : 'Application preview complete'}
              </Copy>
              <Copy>
                {service
                  ? 'A real booking would hold ' + money(price) + ' in escrow until approval.'
                  : 'A real application would appear in Jobs under Applied.'}
              </Copy>
            </>
          ) : (
            <>
              {step === 0 &&
                ('price' in chosen ? (
                  <Cover item={chosen} />
                ) : (
                  <View style={shared.row}>
                    <CategoryIcon name={chosen.category} />
                    <JobShare job={chosen} sample label />
                  </View>
                ))}
              <Copy variant="heading">{chosen.title}</Copy>
              <Copy>{chosen.description}</Copy>
              <View style={[shared.row, shared.card, { padding: space.lg }]}>
                <Copy>{service ? 'Service price' : 'Job budget'}</Copy>
                <Copy variant="heading">{money(price)}</Copy>
              </View>
              {step === 1 && (
                <Copy muted>
                  {service
                    ? 'When you book, you’ll unlock your wallet and confirm the amount.'
                    : 'When you apply, you can change your bid and add a cover letter.'}
                </Copy>
              )}
              <Button
                label={step === 1 ? 'Finish preview' : service ? 'Review booking' : 'Review application'}
                onPress={() => setStep(step + 1)}
              />
            </>
          )}
          <Tap style={{ paddingVertical: 12 }} onPress={reset}>
            <Copy variant="label">Back to listings</Copy>
          </Tap>
        </Reveal>
      ) : (
        <>
          <Choices options={modes} value={mode} select={setMode} />
          {mode === 'Services' ? (
            services.map((item, i) => (
              <Reveal key={item.id} index={i}>
                <ServiceCard
                  item={item}
                  open={() => choose(item)}
                  seller={{
                    id: item.user_id,
                    display_name: i ? 'Lebo M.' : 'Zola K.',
                    location: 'Cape Town',
                    is_verified: false,
                  }}
                />
              </Reveal>
            ))
          ) : (
            <View style={shared.group}>
              {mode === 'Saved' && !saved.length && (
                <>
                  <Art name="search" />
                  <Copy muted>Tap a bookmark in Jobs to save a sample listing.</Copy>
                </>
              )}
              {jobs
                .filter((j) => mode !== 'Saved' || saved.includes(j.id))
                .map((job, i) => (
                  <Reveal key={job.id} index={i}>
                    <JobCard
                      job={job}
                      sample={{
                        saved: saved.includes(job.id),
                        open: () => choose(job),
                        toggle: () =>
                          setSaved((old) =>
                            old.includes(job.id) ? old.filter((id) => id !== job.id) : [...old, job.id],
                          ),
                      }}
                    />
                  </Reveal>
                ))}
            </View>
          )}
        </>
      )}
    </Page>
  );
}
