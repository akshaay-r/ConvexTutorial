import { query, mutation, internalAction } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";

//mutation function
export const sendMessage = mutation({
  args: {
    user: v.string(),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    // console.log("This TypeScript function is running on the server.");
    await ctx.db.insert("messages", {
      user: args.user,
      body: args.body,
    });

    if (args.body.startsWith("/wiki")) {
      // Get the string after the first space
      const topic = args.body.slice(args.body.indexOf(" ") + 1);
      await ctx.scheduler.runAfter(0, internal.chat.getWikipediaSummary, {
        topic,
      });
    }
  },
});

//query function

// export const getMessages = query({
//   args: {},
//   handler: async (ctx) => {
//     // Get most recent messages first
//     const messages = await ctx.db.query("messages").order("desc").take(50);
//     // Reverse the list so that it's in a chronological order.
//     return messages.reverse();
//   },
// });

//Filtr message

export const getMessages = query({
  args: { nameFilter: v.string() },
  handler: async (ctx, args) => {
    const messages = args.nameFilter
      ? await ctx.db
          .query("messages")
          .withIndex("by_user", (q) => q.eq("user", args.nameFilter))
          .order("desc")
          .take(20)
      : await ctx.db.query("messages").order("desc").take(50);
    return messages.reverse();
  },
});

//action function
export const getWikipediaSummary = internalAction({
  args: { topic: v.string() },
  handler: async (ctx, args) => {
    const response = await fetch(
      "https://en.wikipedia.org/w/api.php?format=json&action=query&prop=extracts&exintro&explaintext&redirects=1&titles=" +
        args.topic
    );

    // return getSummaryFromJSON(await response.json());
    const summary = getSummaryFromJSON(await response.json());
    await ctx.scheduler.runAfter(0, api.chat.sendMessage, {
      user: "Wikipedia",
      body: summary,
    });
  },
});

function getSummaryFromJSON(data: any) {
  const firstPageId = Object.keys(data.query.pages)[0];
  return data.query.pages[firstPageId].extract;
}
