// Photography used on the landing page, all from Wikimedia Commons. The CC BY and
// CC BY-SA ones require credit, which the site footer renders from this list.

export interface Photo {
  src: string;
  alt: string;
  credit: string;
  license: string;
  sourceUrl: string;
}

export const PHOTOS = {
  hero: {
    src: "/images/hero-rose-valley.jpg",
    alt: "Dusk over Rose Valley above Okanagan Lake, West Kelowna",
    credit: "Extemporalist",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Winter_sun_sets_over_Rose_Valley.png",
  },
  junkyard: {
    src: "/images/junkyard-car.jpg",
    alt: "A rusted car waiting in a salvage yard",
    credit: "Sean Stratton",
    license: "CC0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Rusty_fender_car_junkyard_(Unsplash).jpg",
  },
  kelowna: {
    src: "/images/kelowna-knox.jpg",
    alt: "Kelowna and Okanagan Lake from Knox Mountain",
    credit: "Sunny Goel",
    license: "CC BY 2.0",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Kelowna_view_from_Knox_Mtn.jpg",
  },
} satisfies Record<string, Photo>;

/** Only the photos whose licence asks for attribution. */
export const PHOTO_CREDITS: Photo[] = Object.values(PHOTOS).filter((photo) => photo.license !== "CC0");
