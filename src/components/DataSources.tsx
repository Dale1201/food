import Link from 'next/link';

const link = 'underline hover:text-ink';

export function DataSources() {
  return (
    <section className="max-w-prose space-y-2 text-xs leading-relaxed text-muted" data-testid="data-sources">
      <h2 className="text-sm font-medium">Food data</h2>
      <p>
        Australian foods: Australian Food Composition Database Release 3 and AUSNUT 2023, © Food Standards Australia New Zealand, used under{' '}
        <a className={link} href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        . Some values are converted, combined or left out. FSANZ does not endorse this app.
      </p>
      <p>US foods: USDA FoodData Central, SR Legacy (2018). Fast food: the chains&apos; own nutrition guides and a 3rd-party database.</p>
      <p>
        Daily targets: Nutrient Reference Values for Australia and New Zealand, © Commonwealth of Australia. Source: National Health and Medical Research Council, used under{' '}
        <a className={link} href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        .
      </p>
      <p>
        Photos: Wikimedia Commons.{' '}
        <Link className={`${link} -my-2.5 inline-block py-2.5`} href="/photo-credits">
          Photo credits
        </Link>
      </p>
      <p>
        Label photos are read with PP-OCR models by PaddlePaddle, used under the{' '}
        <a className={link} href="/ocr/LICENSE.txt" target="_blank" rel="noreferrer">
          Apache License 2.0
        </a>
        .
      </p>
    </section>
  );
}
