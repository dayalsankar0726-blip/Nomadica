// app/api/travel-shorts/route.ts
//
// Third-party YouTube travel films shown on /brand/story ("Travel inspiration"). These are
// NOT Nomadica's own content; each one is credited to its channel on the page.
// Videos added in the dashboard (/admin > Travel videos, stored in Supabase's travel_videos
// table; the demo dashboard's memory on a computer without Supabase keys) replace this list
// as soon as at least one is active; this list is only the fallback.
import { NextRequest, NextResponse } from 'next/server';
import { getTravelVideos } from '@/lib/content/read';

interface VerifiedVideo {
  id: string;
  title: string;
  author: string;
}

const VERIFIED_YOUTUBE_VIDEOS: VerifiedVideo[] = [
  {
    id: "8G61a19Kk5U",
    title: "4K Landscapes of Iceland - Nature Relax Video with Nature Sounds - 10bit color",
    author: "4K Relaxation Channel",
  },
  {
    id: "qAYkbkUE1Og",
    title: "Amazing Nature Scenery of the Mountain Lake - 4K Nature Relax Video with Calm Water Sounds",
    author: "4K Relaxation Channel",
  },
  {
    id: "nHLQAdclFF4",
    title: "Relax with Nature 4K | The World's Most Beautiful Landscapes with Calm Music & Real Sounds",
    author: "4K Relaxation Channel",
  },
  {
    id: "6TYpt1RgnMQ",
    title: "Norway 4K • Calm Nature Relaxation Film with Peaceful Meditation Music",
    author: "Relaxation Film",
  },
  {
    id: "jLqmwvyRhsw",
    title: "FLYING OVER PATAGONIA [4K] Nature Relaxation Film + Calming Music",
    author: "Nature Relaxation Films",
  },
  {
    id: "8sgaz00ni_M",
    title: "Snowy Mistaya Falls Winter Ambience | Banff National Park Waterfall | Canadian Rockies",
    author: "Naturescapes",
  },
  {
    id: "Dqr4kATMQ10",
    title: "North Umpqua River Forest Ambience | Gentle Stream & Birdsong 4K Nature Sounds",
    author: "Naturescapes",
  },
  {
    id: "DZLyixlrMW8",
    title: "Switzerland from the Sky – Alps, Lakes & Iconic Landscapes | 4K Cinematic",
    author: "Sherlock After Midnight",
  },
  {
    id: "aK2pS-Chr-k",
    title: "Switzerland 4K • Peaceful Nature Relaxation Film with Deep Relaxing Music",
    author: "Relaxation Film",
  },
  {
    id: "ViDsz3wK5Hs",
    title: "Switzerland 4K Drone Footage | Crystal Blue Lakes, Alpine Lakes & Mountain Views",
    author: "Velvet Deep",
  },
  {
    id: "HaAhS69lZOM",
    title: "Switzerland Alps 4K Drone Footage | Alpine Paradise",
    author: "Velvet Deep",
  },
  {
    id: "9OociA7H-bQ",
    title: "Switzerland: The Most Beautiful Places in Europe | 4K Travel Video",
    author: "WorldExplorerTV PT",
  },
  {
    id: "FWZRrR77ncI",
    title: "Switzerland 4K | Beautiful Landscapes, Mountains & Picturesque Swiss Villages",
    author: "4K Scenic Relaxation Film",
  },
  {
    id: "b06ThXzoqRI",
    title: "Hallstatt Austria 4K – A Lakeside Fairytale | Nature Relaxation Film",
    author: "Relaxation Film",
  },
  {
    id: "ELVID9_URrQ",
    title: "BULGARIA 4K UHD | Scenic Relaxation Film with Inspiring Cinematic Music",
    author: "4K Scenic Relaxation Film",
  },
];

const POSITIVE_KEYWORDS = [
  "scenery",
  "landscape",
  "nature",
  "mountain",
  "mountains",
  "waterfall",
  "waterfalls",
  "forest",
  "lake",
  "lakes",
  "river",
  "rivers",
  "ocean",
  "sea",
  "beach",
  "sunrise",
  "sunset",
  "drone",
  "aerial",
  "4k",
  "cinematic",
  "earth",
  "planet",
  "wilderness",
  "national park",
  "valley",
  "fjord",
  "alps",
  "nature sounds",
  "nature view",
  "beautiful places",
  "places on earth",
  "landscape photography",
  "nature cinematic",
  "drone footage",
  "scenic drive",
  "nature relax"
];

const NEGATIVE_KEYWORDS = [
  // humans
  "girl",
  "girls",
  "boy",
  "boys",
  "man",
  "men",
  "woman",
  "women",
  "person",
  "people",
  "human",
  "humans",
  "couple",
  "friend",
  "friends",

  // creators
  "vlog",
  "vlogger",
  "travel vlog",
  "traveling",
  "travelling",
  "my trip",
  "day in my life",

  // influencers
  "outfit",
  "fashion",
  "style",
  "model",
  "posing",
  "photo shoot",

  // faces
  "selfie",
  "portrait",
  "reaction",

  // tourism
  "things to do",
  "travel tips",
  "travel hack",
  "guide",
  "itinerary",

  // food
  "food",
  "restaurant",
  "cafe",
  "street food",
  "eat",
  "eating",

  // transportation
  "flight",
  "airplane",
  "airport",
  "business class",

  // social
  "wife",
  "husband",
  "girlfriend",
  "boyfriend",
  "dating",

  // camera creators
  "shot on iphone",
  "camera test",
  "cinematographer",
  "filmmaker",
  "photographer",

  // shorts bait
  "wait for it",
  "you won't believe",
  "must visit",
  "top 10"
];

const COUNTRY_KEYWORDS = [
  "iceland",
  "norway",
  "switzerland",
  "new zealand",
  "canada",
  "alaska",
  "finland",
  "japan",
  "scotland",
  "bhutan"
];

// Simple deterministic seeded random generator
function seededRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

// Seeded Fisher-Yates shuffle to guarantee deterministic sorting
function seededShuffle<T>(array: T[], seed: number): T[] {
  const shuffled = [...array];
  let m = shuffled.length, t, i;
  while (m) {
    const r = seededRandom(seed + m);
    i = Math.floor(r * m--);
    t = shuffled[m];
    shuffled[m] = shuffled[i];
    shuffled[i] = t;
  }
  return shuffled;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const pageToken = searchParams.get('pageToken') || '1';
    const page = parseInt(pageToken, 10);

    if (isNaN(page) || page < 1) {
      return NextResponse.json({ error: 'Invalid pageToken' }, { status: 400 });
    }

    const pageSize = Math.min(Number(searchParams.get('pageSize')) || 10, 24);
    
    // The store's own videos, in the order set in /admin > Travel videos. Without any, the
    // built-in list is filtered and shuffled as before.
    const adminVideos = await getTravelVideos();
    const shuffledVideos = adminVideos
      ? adminVideos.map((v) => ({ id: v.videoId, title: v.title, author: v.channelTitle }))
      : seededShuffle(VERIFIED_YOUTUBE_VIDEOS.filter((video) => {
          const title = video.title.toLowerCase();
          let score = 0;
          for (const word of POSITIVE_KEYWORDS) if (title.includes(word)) score += 3;
          for (const word of COUNTRY_KEYWORDS) if (title.includes(word)) score += 5;
          for (const word of NEGATIVE_KEYWORDS) if (title.includes(word)) score -= 10;
          return score >= 5;
        }), 42);

    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const pageItems = shuffledVideos.slice(startIndex, endIndex);

    // Format the items for frontend consumption
    const videos = pageItems.map((item, idx) => ({
      id: `${item.id}_${page}_${idx}`, // Unique ID for key mapping
      videoId: item.id,
      thumbnail: `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
      title: item.title,
      channelTitle: item.author
    }));

    // If there are more items in the pool, set the next page token
    const hasMore = endIndex < shuffledVideos.length;
    const nextPageToken = hasMore ? String(page + 1) : null;

    return NextResponse.json({
      videos,
      nextPageToken
    });
  } catch (error) {
    console.error('Failed to fetch travel shorts:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
