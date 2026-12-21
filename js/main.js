(function () {
  var D = window.SOVA || {};
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Подбор «С чего начать» ---------- */
  var picker = $("picker");
  var current = { age: null, worry: null };

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }

  function priceFor(worry, age) {
    if (typeof worry.price === "string") return worry.price;
    return age.school ? worry.price.school : worry.price.pre;
  }

  function renderAnswer(blink) {
    var ageId = picker.elements.age.value;
    var worryId = picker.elements.worry.value;
    var age = byId(D.ages, ageId);
    var worry = byId(D.worries, worryId);
    current.age = age;
    current.worry = worry;

    $("s-age").textContent = age.intro;
    $("s-worry").textContent = worry.phrase;
    $("a-title").textContent = worry.start;
    $("a-price").textContent = priceFor(worry, age);
    $("a-why").textContent = worry.why;
    $("a-then").textContent = worry.then;

    if (blink) {
      var owl = $("owl");
      owl.classList.remove("is-blink");
      void owl.getBoundingClientRect();
      owl.classList.add("is-blink");
      var card = $("answer");
      card.classList.remove("is-new");
      void card.offsetWidth;
      card.classList.add("is-new");
    }
  }

  if (picker && D.worries) {
    picker.addEventListener("change", function (e) {
      renderAnswer(true);
      /* На телефоне карточка с ответом ниже кнопок: после выбора проблемы показываем её */
      if (e.target.name === "worry" && window.matchMedia("(max-width: 900px)").matches) {
        var card = $("answer");
        var r = card.getBoundingClientRect();
        if (r.top > window.innerHeight - 160) {
          var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          window.scrollBy({ top: r.top - 110, behavior: reduce ? "auto" : "smooth" });
        }
      }
    });
    renderAnswer(false);
  }

  /* ---------- Переходы к форме с подстановкой темы ---------- */
  var topic = $("f-topic");
  var ageSel = $("f-age");
  var formatSel = $("f-format");

  function fillFromPicker() {
    if (!current.worry) return;
    topic.value = current.age.intro + ", и " + current.worry.phrase + ". Хотим записаться: " +
      current.worry.start.charAt(0).toLowerCase() + current.worry.start.slice(1) + ".";
    for (var i = 0; i < ageSel.options.length; i++) {
      if (ageSel.options[i].value === current.age.label) ageSel.selectedIndex = i;
    }
  }

  var cta = $("a-cta");
  if (cta) cta.addEventListener("click", fillFromPicker);

  document.querySelectorAll("[data-topic]").forEach(function (a) {
    a.addEventListener("click", function () { topic.value = a.getAttribute("data-topic") + "."; });
  });
  document.querySelectorAll("[data-format]").forEach(function (a) {
    a.addEventListener("click", function () {
      formatSel.value = "онлайн";
      if (!topic.value) topic.value = "Хочу заниматься онлайн.";
    });
  });

  /* ---------- Форма записи ---------- */
  var form = $("form");
  var dialog = $("sent");

  function digits(s) { return (s || "").replace(/\D/g, ""); }

  function showErr(id, on) {
    var el = $(id);
    if (el) el.hidden = !on;
  }

  function buildMessage(v) {
    var lines = [
      "Здравствуйте! Хочу записаться в центр «Сова».",
      "Имя: " + v.name,
      "Телефон: " + v.phone,
      "Возраст ребёнка: " + v.age,
      "Формат: " + v.format
    ];
    if (v.topic) lines.push("Запрос: " + v.topic);
    if (v.time) lines.push("Удобное время: " + v.time);
    return lines.join("\n");
  }

  function openDialog(text, mode) {
    $("sent-text").textContent = text;
    var wa = $("sent-wa");
    var note = $("sent-note");
    if (mode === "sent") {
      $("sent-title").textContent = "Заявка отправлена";
      $("sent-lead").textContent = "Администратор свяжется с вами и предложит время. Вот что мы получили:";
      wa.hidden = true;
      $("sent-copy").hidden = true;
      note.textContent = "";
    } else {
      $("sent-title").textContent = "Заявка готова";
      $("sent-lead").textContent = "Так её увидит администратор центра:";
      wa.hidden = false;
      $("sent-copy").hidden = false;
      wa.href = "https://wa.me/" + D.whatsapp + "?text=" + encodeURIComponent(text);
      note.textContent = D.demo
        ? "Демо-версия: сообщение уйдёт в центр, только если вы сами нажмёте «Отправить» в WhatsApp."
        : "Откроется WhatsApp с готовым текстом. Останется нажать «Отправить».";
    }
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
  }

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = {
        name: form.elements.name.value.trim(),
        phone: form.elements.phone.value.trim(),
        age: form.elements.age.value,
        format: form.elements.format.value,
        topic: form.elements.topic.value.trim(),
        time: form.elements.time.value.trim()
      };
      var d = digits(v.phone);
      var badName = v.name.length < 2;
      var badPhone = d.length !== 11;
      var badConsent = !$("f-consent").checked;
      showErr("e-name", badName);
      showErr("e-phone", badPhone);
      showErr("e-consent", badConsent);
      form.elements.name.setAttribute("aria-invalid", badName);
      form.elements.phone.setAttribute("aria-invalid", badPhone);
      if (badName) { form.elements.name.focus(); return; }
      if (badPhone) { form.elements.phone.focus(); return; }
      if (badConsent) { $("f-consent").focus(); return; }

      var text = buildMessage(v);

      if (D.bookingEndpoint) {
        var btn = $("f-submit");
        btn.disabled = true;
        btn.textContent = "Отправляем…";
        fetch(D.bookingEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(v)
        }).then(function (r) {
          if (!r.ok) throw new Error("bad status");
          openDialog(text, "sent");
          form.reset();
        }).catch(function () {
          openDialog(text, "whatsapp");
        }).then(function () {
          btn.disabled = false;
          btn.textContent = "Отправить заявку";
        });
      } else {
        openDialog(text, "whatsapp");
      }
    });

    form.elements.phone.addEventListener("focus", function () {
      if (!this.value) this.value = "+7 ";
    });
  }

  var copy = $("sent-copy");
  if (copy) copy.addEventListener("click", function () {
    var text = $("sent-text").textContent;
    var done = function () { copy.textContent = "Скопировано"; setTimeout(function () { copy.textContent = "Скопировать текст"; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
  });

  if (dialog) dialog.addEventListener("click", function (e) {
    if (e.target === dialog) dialog.close();
  });

  /* ---------- Нижняя панель на телефоне: прячем, когда форма на экране ---------- */
  var bar = $("bar");
  var book = $("zapis");
  if (bar && book && "IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      bar.classList.toggle("is-hidden", entries[0].isIntersecting);
    }, { threshold: 0.15 }).observe(book);
  }
})();
