"use client";

import { useState } from "react";
import { cardClass, inputClass } from "./styles";

export type WishCard = {
  id: string;
  username: string;
  wishes: string[];
  hasImage: boolean;
};

export function WishListSearch({ people }: { people: WishCard[] }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? people.filter((person) => person.username.toLowerCase().includes(needle))
    : people;

  return (
    <>
      <div className="sticky top-0 z-10 -mx-4 mt-6 bg-[#06110d]/85 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:mt-8 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
        <label htmlFor="wish-search" className="sr-only">
          Search wish lists by name
        </label>
        <input
          id="wish-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search for a name"
          autoComplete="off"
          spellCheck={false}
          className={inputClass}
        />
      </div>

      {shown.length === 0 ? (
        <p className={`${cardClass} mt-3 px-5 py-8 text-center text-sm text-white/45`}>
          No wish list matches “{query.trim()}”.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {shown.map((person) => (
            <li key={person.id} className={`${cardClass} p-5 sm:p-6`}>
              <h2 className="text-base font-semibold text-white">{person.username}</h2>

              {person.wishes.length > 0 ? (
                <ol className="mt-3 space-y-1.5">
                  {person.wishes.map((wish, index) => (
                    <li key={index} className="flex gap-3 text-sm leading-relaxed text-white/70">
                      <span className="text-amber-200/60">{index + 1}.</span>
                      <span className="break-words">{wish}</span>
                    </li>
                  ))}
                </ol>
              ) : null}

              {person.hasImage ? (
                <img
                  src={`/api/wish-image/${person.id}`}
                  alt={`${person.username}'s wish list`}
                  className="mt-4 w-full rounded-2xl border border-white/10 bg-black/20 object-contain"
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
