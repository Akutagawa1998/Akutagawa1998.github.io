window.MathJax = {
  tex: {
    tags: "ams",
    inlineMath: [
      ["$", "$"],
      ["\\(", "\\)"],
    ],
  },
  options: {
    renderActions: {
      addCss: [
        200,
        function () {
          if (document.getElementById("mathjax-styles")) return;
          const style = document.createElement("style");
          style.id = "mathjax-styles";
          style.textContent = `
          mjx-container {
            color: inherit;
          }
          mjx-container[display="true"] {
            max-width: 100%;
            min-width: 0;
            overflow-x: auto;
          }
        `;
          document.head.appendChild(style);
        },
        "",
      ],
    },
  },
};
