import credits from "@/data/image-credits.json";

export const metadata = { title: "Image credits" };

type Credit = { type: string; title: string; author: string; license: string; page: string };

export default function ImageCredits() {
  const list = Object.values(credits as Record<string, Credit>).sort((a, b) => a.type.localeCompare(b.type));
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="font-display text-3xl font-semibold">Image credits</h1>
      <p className="mt-2 text-sm text-slate-600">
        Product photos are free stock images from Wikimedia Commons, used to show the kind of toy. They are not photos of the exact product sold.
      </p>
      <ul className="mt-6 divide-y divide-slate-200 text-sm">
        {list.map((c) => (
          <li key={c.page} className="py-3">
            <span className="font-bold">{c.type}</span>: <a href={c.page} className="text-ocean underline" target="_blank" rel="noreferrer">{c.title.replace(/^File:/, "")}</a>
            {" "}by {c.author}, {c.license}
          </li>
        ))}
      </ul>
    </div>
  );
}
