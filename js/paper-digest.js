// Builds the reading list from journal_digest/journal_digest_newest.csv,
// which the monthly trend detector run overwrites and pushes.
(function () {
  var CSV_PATH = "journal_digest/journal_digest_newest.csv";
  var SECTIONS = [
    { id: "top10", pick: "top10pick", reason: "top10reason" },
    { id: "top30", pick: "top30pick", reason: "top30reason" },
    { id: "exploratory", pick: "exploratorypick", reason: "exploratoryreason" }
  ];

  // CSV parser that handles quoted fields containing commas, quotes and newlines.
  function parseCsv(text) {
    var rows = [];
    var row = [];
    var field = "";
    var quoted = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (c !== '"') {
          field += c;
        } else if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else if (c === '"') {
        quoted = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (c !== "\r") {
        field += c;
      }
    }
    if (field || row.length) {
      row.push(field);
      rows.push(row);
    }

    var header = rows.shift() || [];
    return rows.map(function (values) {
      var record = {};
      header.forEach(function (name, index) {
        record[name] = (values[index] || "").trim();
      });
      return record;
    });
  }

  function doiUrl(doi) {
    if (!doi) {
      return "";
    }
    if (/^https?:\/\//i.test(doi)) {
      return doi;
    }
    return "https://" + (/^doi\.org\//i.test(doi) ? "" : "doi.org/") + doi;
  }

  // Titles from Crossref can carry markup such as <i> or <scp>; keep only the text.
  function plainText(value) {
    return value.replace(/<\/?[a-z][^>]*>/gi, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text) {
      node.textContent = text;
    }
    return node;
  }

  function card(record, reasonColumn) {
    var box = element("div", "digest-card");
    var title = element("div", "digest-title");
    var text = plainText(record.title) || "(untitled)";
    var url = doiUrl(record.doi);
    if (url) {
      var link = element("a", "", text);
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      title.appendChild(link);
    } else {
      title.textContent = text;
    }
    box.appendChild(title);
    [
      ["digest-reason", record[reasonColumn]],
      ["digest-authors", record.authors],
      ["digest-journal", record.journal_name]
    ].forEach(function (part) {
      if (part[1]) {
        box.appendChild(element("div", part[0], part[1]));
      }
    });
    return box;
  }

  function showMessage(message) {
    SECTIONS.forEach(function (section) {
      document.getElementById(section.id).replaceChildren(element("p", "digest-meta", message));
    });
  }

  if (window.location.protocol === "file:") {
    showMessage("Unavailable (open via a local server)");
    return;
  }

  var url = new URL(CSV_PATH, window.location.href);
  url.searchParams.set("ts", Date.now().toString());
  fetch(url.toString(), { cache: "no-store" })
    .then(function (response) {
      if (!response.ok) {
        throw new Error("Failed to load reading list");
      }
      return response.text();
    })
    .then(function (text) {
      var records = parseCsv(text);
      SECTIONS.forEach(function (section) {
        var cards = records
          .filter(function (record) {
            return Number(record[section.pick]) === 1;
          })
          .map(function (record) {
            return card(record, section.reason);
          });
        var container = document.getElementById(section.id);
        if (cards.length) {
          container.replaceChildren.apply(container, cards);
        } else {
          container.replaceChildren(element("p", "digest-meta", "No picks this month."));
        }
      });
    })
    .catch(function () {
      showMessage("The reading list could not be loaded.");
    });
})();
