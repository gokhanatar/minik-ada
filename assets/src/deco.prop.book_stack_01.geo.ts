import { defineRecipe } from "../../packages/geo/src/index";

// Book stack: chubby colored books stacked on top of each other, each slightly rotated.
export default defineRecipe({
  id: "deco.prop.book_stack_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["book", "stack", "prop"],
  params: {
    count: { min: 2, max: 4, step: 1, default: 3 },
  },
  build(g, p) {
    const cols = [g.color("coral", 2), g.color("sky", 2), g.color("honey", 2), g.color("sky", 3)];
    const sizes = [
      [0.36, 0.08, 0.27],
      [0.32, 0.07, 0.24],
      [0.3, 0.09, 0.22],
      [0.26, 0.07, 0.2],
    ] as const;
    const yaws = [0, 9, -6, 14];
    const books = [];
    let y = 0;
    for (let i = 0; i < p.count; i++) {
      const s = sizes[i]!;
      books.push(g.stand(g.paint(g.roundedBox([s[0], s[1], s[2]], g.P1), cols[i]!), [i * 0.01, y, -i * 0.008], [0, yaws[i]!, 0]));
      y += s[1];
    }
    return g.merge(...books);
  },
});
