'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useState } from 'react';
import { api, useApi } from '@/components/api/api';
import Link from 'next/link';
import Image from 'next/image';
import { getShopifyImageUrl } from '@/lib/images/shopifyImage';
import { useSiteSettings } from '@/lib/settings/SiteSettingsProvider';
import { bannerBackground, pageBanner } from '@/lib/settings/page-banners';
import { sortByCollectionOrder } from '@/lib/settings/site-settings';

export default function CollectionsPage() {
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useApi(() => api.collections.list(), [attempt]);
  // Order set in the dashboard (Settings → Website details); others follow in Shopify's order.
  const { settings } = useSiteSettings();
  const banner = pageBanner(settings.banners, 'collections');

  const collections = data?.collections?.edges?.map((edge: any) => edge.node) || [];

  const sortedCollections = sortByCollectionOrder(collections, settings.collectionOrder);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundImage: bannerBackground(settings.banners, 'collections'),
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        padding: 'clamp(3rem, 5vw, 6rem) clamp(1.25rem, 3.5vw, 3.5rem)',
      }}
    >
      <div style={{ maxWidth: 'clamp(1400px, 92vw, 1720px)', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ textAlign: 'left', marginBottom: 'clamp(2rem, 3.5vw, 3.5rem)' }}>
          {banner.text && (
            <p
              style={{
                fontFamily: "'Montserrat', sans-serif",
                fontSize: 'clamp(0.75rem, 0.9vw, 0.875rem)',
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                fontWeight: 600,
                color: '#6B4E37',
                marginBottom: '0.625rem',
              }}
            >
              {banner.text}
            </p>
          )}
          <h1
            style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: 'clamp(2.5rem, 4vw, 4.5rem)',
              fontWeight: 700,
              color: '#1E1E1E',
              letterSpacing: '-0.035em',
              lineHeight: 1.12,
              textAlign: 'left',
              margin: 0,
            }}
          >
            {banner.title}
          </h1>
        </div>

        {/* Error State */}
        {error && !loading && (
          <div role="alert" style={{ padding: '3rem', textAlign: 'center', fontFamily: "'Montserrat', sans-serif", color: '#1E1E1E' }}>
            <p style={{ fontSize: '1.125rem', marginBottom: '1.25rem' }}>We couldn&apos;t load the collections.</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="collection-focus"
              style={{ padding: '0.75rem 1.75rem', backgroundColor: '#6B4E37', color: '#FFFFFF', border: 'none', borderRadius: '4px', fontWeight: 600, cursor: 'pointer', fontFamily: "'Montserrat', sans-serif" }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && collections.length === 0 && (
          <div style={{ padding: '3rem', textAlign: 'center', fontFamily: "'Montserrat', sans-serif", color: '#1E1E1E' }}>
            <p style={{ fontSize: '1.125rem', marginBottom: '1rem' }}>No collections to show yet.</p>
            <Link href="/shop" className="collection-focus" style={{ color: '#6B4E37', fontWeight: 600 }}>
              Browse all products
            </Link>
          </div>
        )}

        {/* Collections Grid Enlarged for Bigger Screens */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 md:gap-7 lg:gap-8 xl:gap-10 2xl:gap-12">
          {loading && collections.length === 0
            ? [1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  style={{
                    aspectRatio: '1/1',
                    backgroundColor: 'rgba(235, 230, 222, 0.6)',
                    borderRadius: '12px',
                    animation: 'shimmer 1.5s infinite',
                  }}
                />
              ))
            : sortedCollections.map((col: any) => (
                <Link
                  key={col.id || col.handle}
                  href={`/collections/${encodeURIComponent(col.handle)}`}
                  className="collection-focus"
                  style={{ textDecoration: 'none', display: 'block', borderRadius: '12px' }}
                >
                  <div
                    className="img-hover-zoom"
                    style={{
                      position: 'relative',
                      aspectRatio: '1/1',
                      overflow: 'hidden',
                      borderRadius: '12px',
                      backgroundColor: '#FFFFFF',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.06)',
                      border: '1px solid rgba(30, 30, 30, 0.08)',
                      transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.boxShadow = '0 16px 36px rgba(0, 0, 0, 0.12)';
                      e.currentTarget.style.transform = 'translateY(-4px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.boxShadow = '0 8px 24px rgba(0, 0, 0, 0.06)';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }}
                  >
                    {col.image?.url ? (
                      <Image
                        src={getShopifyImageUrl(col.image.url, 800)}
                        alt={col.title || 'Collection'}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                        style={{ objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          backgroundColor: '#EAE6DF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <span
                          style={{
                            fontFamily: "'Playfair Display', serif",
                            color: 'rgba(30, 30, 30, 0.7)',
                            fontSize: '1.125rem',
                          }}
                        >
                          {col.title}
                        </span>
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'center', marginTop: '1rem', padding: '0 0.5rem' }}>
                    <h2
                      style={{
                        fontFamily: "'Playfair Display', serif",
                        fontSize: 'clamp(1.1rem, 1.35vw, 1.45rem)',
                        fontWeight: 600,
                        color: '#1E1E1E',
                        marginBottom: '0.35rem',
                        lineHeight: 1.25,
                        letterSpacing: '-0.01em',
                      }}
                    >
                      {col.title}
                    </h2>
                    {col.description ? (
                      <p
                        style={{
                          fontFamily: "'Montserrat', sans-serif",
                          fontSize: 'clamp(0.8125rem, 0.95vw, 0.975rem)',
                          color: 'rgba(30, 30, 30, 0.65)',
                          lineHeight: '1.45',
                        }}
                      >
                        {col.description}
                      </p>
                    ) : null}
                  </div>
                </Link>
              ))}
        </div>
      </div>
      <style>{`.collection-focus:focus-visible{outline:2px solid #6B4E37;outline-offset:4px;}`}</style>
    </div>
  );
}
