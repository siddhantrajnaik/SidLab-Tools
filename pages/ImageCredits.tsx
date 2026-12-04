import React from 'react';
import { PageHeader, Card } from '../components/UI';
import { IMAGE_CREDITS } from '../components/imageCredits';

const ImageCredits: React.FC = () => (
  <div className="space-y-6 max-w-3xl mx-auto">
    <PageHeader title="Image credits" description="The photos on the home page, all from Wikimedia Commons." />
    <Card>
      <p className="text-sm text-slate-600 mb-4">
        Each photo is used under the licence listed, cropped to fit the card and resized.
      </p>
      <ul className="divide-y divide-slate-100">
        {IMAGE_CREDITS.map(c => (
          <li key={c.id} className="py-3 flex gap-4 items-center">
            <img src={`tools/${c.id}.webp`} alt="" loading="lazy" className="h-12 w-20 object-cover rounded shrink-0 bg-slate-100" />
            <div className="text-sm min-w-0">
              <a href={c.source} target="_blank" rel="noopener noreferrer" className="font-medium text-slate-900 hover:underline break-words">{c.file}</a>
              <p className="text-slate-500">
                {c.author} ·{' '}
                {c.licenseUrl
                  ? <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">{c.license}</a>
                  : c.license}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  </div>
);

export default ImageCredits;
