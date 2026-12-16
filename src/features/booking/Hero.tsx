import heroImage from '@/assets/hero-workspace.jpg';

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-scrim">
      <img src={heroImage} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-50" />
      {/* Dark scrim keeps white text above WCAG 2.2 AA contrast (4.5:1) over the photograph. */}
      <div className="absolute inset-0 -z-10 bg-scrim/60" />
      <div className="mx-auto max-w-page px-2 py-10 md:px-3 md:py-14">
        <h1 className="max-w-[720px] text-4xl font-extrabold tracking-tight text-white md:text-5xl">
          Find your perfect workspace.
        </h1>
        <p className="mt-2 max-w-[640px] text-lg text-white">
          From focused discussions to big ideas, discover the right space for your next meeting.
        </p>
      </div>
    </section>
  );
}
