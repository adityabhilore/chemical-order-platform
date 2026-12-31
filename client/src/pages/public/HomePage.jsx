// Home page (storefront look, decision D-066). Every statement is true about how the
// platform works: no invented products, prices, numbers, customers or certifications.
// Hero text, "Why choose us" cards and contact details come from Admin > Site content;
// categories, featured products and articles come from the API and are hidden when empty.
import { PageTitle } from '../../site/PageTitle.jsx';
import { DEFAULT_HOME_TITLE } from '@bhilore/shared/constants/content';
import { useSite } from '../../site/site-context.js';
import { CategoriesSection, FeaturedProductsSection } from './home/CatalogueSections.jsx';
import { Hero } from './home/Hero.jsx';
import { ContactBand, Highlights, HowItWorks, LatestArticles } from './home/Sections.jsx';

export default function HomePage() {
  const { settings } = useSite();
  return (
    <>
      <PageTitle title={settings?.tagline || DEFAULT_HOME_TITLE} />
      <Hero />
      <CategoriesSection />
      <FeaturedProductsSection />
      <Highlights />
      <HowItWorks />
      <LatestArticles />
      <ContactBand />
    </>
  );
}
