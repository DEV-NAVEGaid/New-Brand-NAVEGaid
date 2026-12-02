"use client";

import { VerticalTestimonialColumn } from "./VerticalTestimonialColumn";
import { testimonials } from "@/lib/data/testimonials";

export default function TestimonialsMasonryGrid() {
  // Distribute testimonials into columns (round-robin)
  const column1 = testimonials.filter((_, i) => i % 3 === 0);
  const column2 = testimonials.filter((_, i) => i % 3 === 1);
  const column3 = testimonials.filter((_, i) => i % 3 === 2);

  // For tablet: distribute into 2 columns
  const tabletColumn1 = testimonials.filter((_, i) => i % 2 === 0);
  const tabletColumn2 = testimonials.filter((_, i) => i % 2 === 1);

  return (
    <section className="relative bg-white py-12 sm:py-16 md:py-20 lg:py-24">
      <div className="px-page-9">
        {/* Desktop: 3 columns (down, up, down) */}
        <div className="hidden lg:grid lg:grid-cols-3 gap-6 lg:gap-8">
          <VerticalTestimonialColumn testimonials={column1} direction="up" />
          <VerticalTestimonialColumn testimonials={column2} direction="down" />
          <VerticalTestimonialColumn testimonials={column3} direction="up" />
        </div>

        {/* Tablet: 2 columns (up, down) */}
        <div className="hidden md:grid md:grid-cols-2 lg:hidden gap-6">
          <VerticalTestimonialColumn
            testimonials={tabletColumn1}
            direction="up"
          />
          <VerticalTestimonialColumn
            testimonials={tabletColumn2}
            direction="down"
          />
        </div>

        {/* Mobile: 1 column (down) */}
        <div className="md:hidden">
          <VerticalTestimonialColumn
            testimonials={testimonials}
            direction="up"
          />
        </div>
      </div>
    </section>
  );
}
