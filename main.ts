// Boost X entry program — make.fun bounty boost-x-daily-20261215-2000
//
// Reads POSTS.json (the list of X post addresses that form the entry),
// validates it against the bounty rules that can be checked offline,
// and prints a JSON summary. Standard library only, no network.
//
// Offline-checkable rules:
//   - between 1 and 4 posts
//   - every address is an https x.com / twitter.com post URL
//   - no duplicate post ids
//   - every post comes from the same account

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type PostsFile = {
  account: string;
  play_code: string;
  bounty: string;
  posts: string[];
};

type ParsedPost = {
  url: string;
  account: string;
  id: string;
};

function parsePostUrl(raw: string): ParsedPost {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error(`not a URL: ${raw}`);
  }
  if (url.protocol !== "https:") {
    throw new Error(`post address must be https: ${raw}`);
  }
  const host = url.hostname.toLowerCase();
  if (host !== "x.com" && host !== "www.x.com" && host !== "twitter.com" && host !== "www.twitter.com") {
    throw new Error(`post address must be on x.com: ${raw}`);
  }
  const parts = url.pathname.split("/").filter((p) => p.length > 0);
  // Expected shape: /<account>/status/<id>
  if (parts.length !== 3 || parts[1] !== "status" || !/^\d+$/.test(parts[2])) {
    throw new Error(`post address must look like /<account>/status/<id>: ${raw}`);
  }
  return {
    url: `https://x.com/${parts[0]}/status/${parts[2]}`,
    account: parts[0],
    id: parts[2],
  };
}

function loadPosts(): PostsFile {
  const here = dirname(fileURLToPath(import.meta.url));
  const text = readFileSync(join(here, "POSTS.json"), "utf8");
  const data = JSON.parse(text) as PostsFile;
  if (!Array.isArray(data.posts)) {
    throw new Error("POSTS.json: posts must be an array");
  }
  return data;
}

function validate(data: PostsFile): ParsedPost[] {
  if (data.posts.length < 1 || data.posts.length > 4) {
    throw new Error(`entry needs 1 to 4 posts, found ${data.posts.length}`);
  }
  const parsed = data.posts.map(parsePostUrl);

  const seen = new Set<string>();
  for (const post of parsed) {
    if (seen.has(post.id)) {
      throw new Error(`duplicate post id: ${post.id}`);
    }
    seen.add(post.id);
  }

  const accounts = new Set(parsed.map((p) => p.account.toLowerCase()));
  if (accounts.size !== 1) {
    throw new Error(`all posts must come from one account, found: ${[...accounts].join(", ")}`);
  }
  const [onlyAccount] = [...accounts];
  if (onlyAccount === "makefunai") {
    throw new Error("posts must not come from @makefunai itself");
  }
  if (data.account && data.account.toLowerCase() !== onlyAccount) {
    throw new Error(`POSTS.json account ${data.account} does not match post account ${onlyAccount}`);
  }
  if (!data.play_code || !data.play_code.startsWith("makefun-")) {
    throw new Error("POSTS.json: play_code missing or malformed");
  }
  return parsed;
}

function main(): void {
  const data = loadPosts();
  const posts = validate(data);
  const summary = {
    bounty: data.bounty,
    account: posts[0].account,
    play_code: data.play_code,
    post_count: posts.length,
    posts: posts.map((p) => p.url),
    scoring: "2 points per repost, 2 per quote, 1 per like, summed over all posts",
    status: "valid",
  };
  console.log(JSON.stringify(summary, null, 2));
}

main();
