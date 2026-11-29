// The list of sources. This file is the truth; the database table mirrors it
// and adds each source's health. All addresses were checked from the server.
//
// weight: how much an outlet counts towards a story's coverage bonus.
// Community sources carry their own signal (points) and have weight 0.

export type SourceKind = 'feed' | 'hn' | 'hf_papers' | 'anthropic_news'
export type SourceCategory = 'lab' | 'press' | 'community' | 'people' | 'research' | 'releases'

export interface Source {
  id: string
  name: string
  kind: SourceKind
  url: string
  siteUrl: string
  category: SourceCategory
  weight: number
  // Who is behind the source, where one company has several of them here. Its
  // channels together count as one outlet: see coverageBonus in rank.ts.
  publisher?: string
  // An own limit for the age of an entry, for a source that dates an entry
  // days before it lists it. Without it MAX_AGE_HOURS applies.
  maxAgeHours?: number
}

type Extra = Pick<Source, 'publisher' | 'maxAgeHours'>

export const publisherOf = (source: Source): string => source.publisher ?? source.id

const feed = (id: string, name: string, category: SourceCategory, url: string, siteUrl: string, weight = 1, extra: Extra = {}): Source => ({
  id, name, kind: 'feed', url, siteUrl, category, weight, ...extra,
})

const releases = (repo: string, name: string, extra: Extra = {}): Source =>
  feed(`gh-${repo.replace('/', '-').toLowerCase()}`, `${name} releases`, 'releases', `https://github.com/${repo}/releases.atom`, `https://github.com/${repo}`, 0.5, extra)

const ANTHROPIC: Extra = { publisher: 'anthropic' }
const OPENAI: Extra = { publisher: 'openai' }
const GOOGLE: Extra = { publisher: 'google' }
const HUGGING_FACE: Extra = { publisher: 'huggingface' }

// arXiv has no feed for a subject, but its search answers in Atom: papers in
// the AI categories that name the subject in their title, newest first.
const ARXIV_MINDS_TERMS = ['consciousness', 'sentience', '"model welfare"', '"AI welfare"', '"moral status"', '"moral patienthood"', '"digital minds"']
const ARXIV_MINDS = `https://export.arxiv.org/api/query?${new URLSearchParams({
  search_query: `(cat:cs.AI OR cat:cs.CL OR cat:cs.CY OR cat:cs.LG) AND (${[...ARXIV_MINDS_TERMS.map((term) => `ti:${term}`), 'abs:"model welfare"', 'abs:"AI welfare"'].join(' OR ')})`,
  sortBy: 'submittedDate',
  sortOrder: 'descending',
  max_results: '40',
})}`

export const SOURCES: Source[] = [
  // Labs and vendors. Anthropic's pages have no feed; both are read by the
  // same reader, whatever the kind is called.
  { id: 'anthropic', name: 'Anthropic', kind: 'anthropic_news', url: 'https://www.anthropic.com/news', siteUrl: 'https://www.anthropic.com/news', category: 'lab', weight: 1, ...ANTHROPIC },
  { id: 'anthropic-research', name: 'Anthropic Research', kind: 'anthropic_news', url: 'https://www.anthropic.com/research', siteUrl: 'https://www.anthropic.com/research', category: 'lab', weight: 1, ...ANTHROPIC },
  feed('claude-blog', 'Claude Blog', 'lab', 'https://claude.com/resources/articles/rss.xml', 'https://claude.com/blog', 1, ANTHROPIC),
  feed('openai', 'OpenAI', 'lab', 'https://openai.com/news/rss.xml', 'https://openai.com/news', 1, OPENAI),
  feed('deepmind', 'Google DeepMind', 'lab', 'https://deepmind.google/blog/rss.xml', 'https://deepmind.google/blog', 1, GOOGLE),
  feed('google-ai', 'Google AI', 'lab', 'https://blog.google/technology/ai/rss/', 'https://blog.google/technology/ai', 1, GOOGLE),
  feed('google-research', 'Google Research', 'lab', 'https://research.google/blog/rss/', 'https://research.google/blog', 1, GOOGLE),
  feed('google-developers', 'Google Developer Tools', 'lab', 'https://blog.google/innovation-and-ai/technology/developers-tools/rss/', 'https://blog.google/innovation-and-ai/technology/developers-tools', 1, GOOGLE),
  feed('mistral', 'Mistral AI', 'lab', 'https://mistral.ai/rss.xml', 'https://mistral.ai/news'),
  feed('huggingface', 'Hugging Face', 'lab', 'https://huggingface.co/blog/feed.xml', 'https://huggingface.co/blog', 1, HUGGING_FACE),
  feed('apple-ml', 'Apple Machine Learning Research', 'lab', 'https://machinelearning.apple.com/rss.xml', 'https://machinelearning.apple.com'),
  feed('nvidia', 'NVIDIA', 'lab', 'https://blogs.nvidia.com/feed/', 'https://blogs.nvidia.com'),
  feed('aws-ml', 'AWS Machine Learning', 'lab', 'https://aws.amazon.com/blogs/machine-learning/feed/', 'https://aws.amazon.com/blogs/machine-learning'),
  feed('github-ai', 'GitHub', 'lab', 'https://github.blog/ai-and-ml/feed/', 'https://github.blog/ai-and-ml'),
  feed('mcp', 'Model Context Protocol', 'lab', 'https://blog.modelcontextprotocol.io/index.xml', 'https://blog.modelcontextprotocol.io', 0.8),

  // Press
  feed('verge', 'The Verge', 'press', 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', 'https://www.theverge.com/ai-artificial-intelligence'),
  feed('techcrunch', 'TechCrunch', 'press', 'https://techcrunch.com/category/artificial-intelligence/feed/', 'https://techcrunch.com/category/artificial-intelligence'),
  feed('ars', 'Ars Technica', 'press', 'https://arstechnica.com/ai/feed/', 'https://arstechnica.com/ai'),
  feed('mit-tr', 'MIT Technology Review', 'press', 'https://www.technologyreview.com/topic/artificial-intelligence/feed', 'https://www.technologyreview.com/topic/artificial-intelligence'),
  feed('wired', 'Wired', 'press', 'https://www.wired.com/feed/tag/ai/latest/rss', 'https://www.wired.com/tag/artificial-intelligence'),
  feed('decoder', 'The Decoder', 'press', 'https://the-decoder.com/feed/', 'https://the-decoder.com'),
  feed('marktechpost', 'MarkTechPost', 'press', 'https://www.marktechpost.com/feed/', 'https://www.marktechpost.com', 0.5),

  // Community: what practitioners pass around
  { id: 'hn', name: 'Hacker News', kind: 'hn', url: 'https://hn.algolia.com/api/v1/search_by_date', siteUrl: 'https://news.ycombinator.com', category: 'community', weight: 0 },
  feed('lobsters', 'Lobsters', 'community', 'https://lobste.rs/t/ai.rss', 'https://lobste.rs/t/ai', 0),

  // People
  feed('willison', 'Simon Willison', 'people', 'https://simonwillison.net/atom/everything/', 'https://simonwillison.net', 0.8),
  feed('import-ai', 'Import AI', 'people', 'https://importai.substack.com/feed', 'https://importai.substack.com', 0.8),
  feed('latent-space', 'Latent Space', 'people', 'https://www.latent.space/feed', 'https://www.latent.space', 0.8),
  feed('interconnects', 'Interconnects', 'people', 'https://www.interconnects.ai/feed', 'https://www.interconnects.ai', 0.8),
  feed('ahead-of-ai', 'Ahead of AI', 'people', 'https://magazine.sebastianraschka.com/feed', 'https://magazine.sebastianraschka.com', 0.8),
  feed('one-useful-thing', 'One Useful Thing', 'people', 'https://www.oneusefulthing.org/feed', 'https://www.oneusefulthing.org', 0.8),
  feed('experience-machines', 'Experience Machines', 'people', 'https://experiencemachines.substack.com/feed', 'https://experiencemachines.substack.com', 0.8),

  // Research, alignment and safety. The daily papers are other people's work
  // that Hugging Face lists, so they are not one of its own channels.
  { id: 'hf-papers', name: 'Hugging Face Daily Papers', kind: 'hf_papers', url: 'https://huggingface.co/api/daily_papers?limit=50', siteUrl: 'https://huggingface.co/papers', category: 'research', weight: 0.8 },
  feed('alignment-forum', 'Alignment Forum', 'research', 'https://www.alignmentforum.org/feed.xml', 'https://www.alignmentforum.org', 0.8),
  feed('metr', 'METR', 'research', 'https://metr.org/feed.xml', 'https://metr.org/blog', 0.8),
  feed('redwood', 'Redwood Research', 'research', 'https://blog.redwoodresearch.org/feed', 'https://blog.redwoodresearch.org', 0.8),
  feed('openai-alignment', 'OpenAI Alignment', 'research', 'https://alignment.openai.com/rss.xml', 'https://alignment.openai.com', 0.8, OPENAI),
  feed('transformer-circuits', 'Transformer Circuits', 'research', 'https://transformer-circuits.pub/feed.xml', 'https://transformer-circuits.pub', 0.8, ANTHROPIC),
  feed('epoch', 'Epoch AI', 'research', 'https://epochai.substack.com/feed', 'https://epochai.substack.com', 0.8),
  feed('ai-safety-newsletter', 'AI Safety Newsletter', 'research', 'https://newsletter.safe.ai/feed', 'https://newsletter.safe.ai', 0.8),
  feed('transformer', 'Transformer', 'press', 'https://www.transformernews.ai/feed', 'https://www.transformernews.ai', 0.8),

  // AI consciousness, sentience and model welfare. arXiv dates a paper by its
  // submission and lists it up to four days later, hence the week.
  feed('digital-minds', 'Digital Minds Newsletter', 'research', 'https://www.digitalminds.news/feed', 'https://www.digitalminds.news', 0.8),
  feed('arxiv-minds', 'arXiv: AI consciousness and welfare', 'research', ARXIV_MINDS, 'https://arxiv.org/search/?searchtype=all&query=%22AI+consciousness%22+OR+%22AI+welfare%22+OR+%22model+welfare%22&order=-announced_date_first', 0.5, { maxAgeHours: 168 }),

  // Releases of tools many people build on
  releases('anthropics/claude-code', 'Claude Code', ANTHROPIC),
  releases('openai/codex', 'Codex', OPENAI),
  releases('ollama/ollama', 'Ollama'),
  releases('huggingface/transformers', 'Transformers', HUGGING_FACE),
  releases('vllm-project/vllm', 'vLLM'),
  releases('langchain-ai/langgraph', 'LangGraph'),
  feed('cursor', 'Cursor changelog', 'releases', 'https://cursor.com/changelog/rss.xml', 'https://cursor.com/changelog', 0.5),
]
