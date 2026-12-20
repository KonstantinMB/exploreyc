import { ProductRoadmap } from '../components/ProductRoadmap';

export function RoadmapPage() {
  return (
    <div className="bg-background font-sans">
      <div className="container mx-auto px-4 py-10 md:py-12">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground mb-2">
            Product Roadmap
          </h1>
          <p className="text-muted-foreground">
            Features we&apos;re building and what&apos;s coming next
          </p>
        </div>

        {/* Roadmap Content */}
        <ProductRoadmap />
      </div>
    </div>
  );
}
