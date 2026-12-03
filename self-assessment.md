---
title: "Self-assessment"
permalink: /self-assessment/
description: "Privately score your own use of each P-SSCRM control, add notes, and see a radar chart. Everything stays in your browser."
# Score meanings. Edit the labels and examples here and the legend, the tooltips
# and the screen-reader labels all follow.
scale:
  - { value: "0",    short: "0",    label: "Not started",  examples: ["We haven’t started doing that (yet)", "We plan to work on that next year", "This control is not a priority for us."] }
  - { value: "0.25", short: ".25",  label: "Emerging",  examples: ["We have one team piloting this control", "We have started to train the security champions on this control."] }
  - { value: "0.5",  short: ".5",   label: "Progress being made",  examples: ["We purchased a tool, and several engineers have been using it", "We are getting the kinks out of our use of this control."] }
  - { value: "0.75", short: ".75",  label: "Close to implementing",  examples: ["This control is fully adopted by two teams, and we’re spreading it to more teams now", "We are refining our implementation of all aspects of this control."] }
  - { value: "1",    short: "1",    label: "Task implemented",  examples: ["We’ve been doing that for years", "We have focused on implementing this control over this past year, and all teams are doing that now."] }
---

Score how well your organization follows each control, add your own notes, and
open the radar chart to see where you are strong or thin. Your scores and notes are saved only in this
browser, so nothing is shared or sent anywhere. This is an informal, qualitative
exercise with no official score; for a formal, interview-based assessment see
[Measure and Improve]({{ "/participate/" | relative_url }}).

{% assign sa_groups = site.groups | where_exp: "g", "g.slug != 'u'" | sort: "weight" %}
<div class="sa" id="sa">
  <div class="sa-legend" aria-label="What each score means">
    <p class="sa-legend-title">What the scores mean</p>
    <ul class="sa-legend-list">
      {% for step in page.scale %}<li><span class="sa-legend-head"><span class="sa-legend-val">{{ step.short }}</span><strong>{{ step.label }}</strong></span><ul class="sa-legend-examples">{% for ex in step.examples %}<li>&ldquo;{{ ex }}&rdquo;</li>{% endfor %}</ul></li>{% endfor %}
    </ul>
  </div>
  <noscript><p class="sa-notice">Self-assessment needs JavaScript to save your scores in this browser.</p></noscript>
  <p class="sa-notice" id="sa-storage-warning" hidden>This browser is blocking storage, so your scores will be lost when you leave the page. Use <strong>Your data &rarr; Export</strong> to keep a copy.</p>

  <div class="sa-top">
    <p class="sa-progress" id="sa-progress" aria-live="polite"></p>
    <button type="button" class="expand-all-btn sa-radar-btn" id="sa-radar-btn" aria-expanded="false" aria-controls="sa-radar">View radar chart</button>
    <details class="sa-data" id="sa-data">
      <summary class="expand-all-btn">Your data</summary>
      <div class="sa-data-menu">
        <div class="sa-data-actions">
          <button type="button" class="expand-all-btn" id="sa-export">Export</button>
          <button type="button" class="expand-all-btn" id="sa-import">Import</button>
          <button type="button" class="expand-all-btn" id="sa-clear">Clear all</button>
        </div>
        <p>Saved only in this browser. Export keeps a copy, or moves your scores to another device or browser.</p>
        <input type="file" id="sa-import-file" accept="application/json,.json" hidden>
      </div>
    </details>
  </div>

  <div class="sa-cols">
    {% for group in sa_groups %}
      {% assign practices = site.practices | where: "group", group.slug | sort: "weight" %}
      <div class="fw-col fw-col-{{ group.slug }} sa-col">
        <p class="fw-col-head sa-col-head"><span class="fw-col-name">{{ group.title }}</span></p>
        {% for practice in practices %}
          {% assign pcontrols = site.controls | where: "practice", practice.slug | sort: "weight" %}
          <button type="button" class="sa-tile" data-practice="{{ practice.slug }}" data-code="{{ practice.code }}" data-group="{{ group.slug }}" data-title="{{ practice.title | escape }}" aria-pressed="false" aria-controls="sa-panel-{{ practice.slug }}">
            <span class="sa-tile-main">
              <span class="sa-tile-name"><span class="code-badge">{{ practice.code }}</span> {{ practice.title }}</span>
              <span class="sa-pips" aria-hidden="true">{% for c in pcontrols %}<i></i>{% endfor %}</span>
            </span>
            <span class="sa-tile-score" data-score>&ndash;</span>
          </button>
        {% endfor %}
      </div>
    {% endfor %}
  </div>

  {% for group in sa_groups %}
    {% assign practices = site.practices | where: "group", group.slug | sort: "weight" %}
    {% for practice in practices %}
      {% assign pcontrols = site.controls | where: "practice", practice.slug | sort: "weight" %}
      <section class="sa-panel fw-group-{{ group.slug }}" id="sa-panel-{{ practice.slug }}" data-practice="{{ practice.slug }}" aria-labelledby="sa-panel-{{ practice.slug }}-title" hidden>
        <div class="sa-panel-head">
          <h2 id="sa-panel-{{ practice.slug }}-title"><a class="code-badge sa-code-link" href="{{ "/framework/" | relative_url }}#{{ practice.slug }}" target="_blank" rel="noopener" title="See {{ practice.code }} in the framework (opens in a new tab)">{{ practice.code }}</a> {{ practice.title }}</h2>
          <span class="sa-panel-avg" data-avg></span>
          <button type="button" class="sa-icon-btn" data-toggle-note="practice" aria-expanded="false" aria-label="Note on {{ practice.title | escape }}" title="Note on this practice">{% include icon.html name="note" %}</button>
          <button type="button" class="sa-text-btn" data-hide-scored aria-pressed="false">Hide scored</button>
          <button type="button" class="sa-icon-btn" data-close aria-label="Close" title="Close">&times;</button>
        </div>
        <div class="sa-note" data-practice-note hidden>
          <label class="sa-note-label" for="sa-pn-{{ practice.slug }}">Your note on this practice</label>
          <textarea id="sa-pn-{{ practice.slug }}" rows="3" maxlength="5000" data-note-for="practice" placeholder="Private to this browser"></textarea>
        </div>
        <ul class="sa-controls">
          {% for control in pcontrols %}
            <li class="sa-control" data-control="{{ control.slug }}" data-code="{{ control.code }}" data-fw="{% for fw in control.frameworks %}{{ fw[0] }} {% endfor %}">
              <div class="sa-control-row">
                <a class="code-badge sa-code-link" href="{{ "/framework/" | relative_url }}#{{ control.slug }}" target="_blank" rel="noopener" title="See {{ control.code }} in the framework (opens in a new tab)">{{ control.code }}</a>
                <span class="sa-control-title">{{ control.title }}</span>
                <fieldset class="sa-scale">
                  <legend class="visually-hidden">Your score for {{ control.code }} {{ control.title }}</legend>
                  {% for step in page.scale %}
                    <label data-tip="{{ step.label | escape }}: {{ step.examples | join: " / " | escape }}"><input type="radio" name="sa-s-{{ control.slug }}" value="{{ step.value }}" aria-label="{{ step.value }}, {{ step.label | escape }}"><span>{{ step.short }}</span></label>
                  {% endfor %}
                </fieldset>
                <button type="button" class="sa-icon-btn" data-toggle-note="control" aria-expanded="false" aria-label="Note on {{ control.code }}" title="Note">{% include icon.html name="note" %}</button>
                <button type="button" class="sa-icon-btn sa-chevron" data-toggle-more aria-expanded="false" aria-label="Details for {{ control.code }}" title="Details"></button>
              </div>
              <div class="sa-note" data-control-note hidden>
                <label class="visually-hidden" for="sa-cn-{{ control.slug }}">Your note on {{ control.code }}</label>
                <textarea id="sa-cn-{{ control.slug }}" rows="3" maxlength="5000" data-note-for="control" placeholder="Private to this browser"></textarea>
              </div>
              <div class="sa-more" data-more hidden>
                {% if control.definition %}<p class="fw-definition">{{ control.definition }}</p>{% endif %}
                {% if control.questions and control.questions.size > 0 %}
                  <p class="fw-label">Assessment questions</p>
                  <ul>{% for q in control.questions %}<li>{{ q.text }}</li>{% endfor %}</ul>
                {% endif %}
                <p><a href="{{ "/framework/" | relative_url }}#{{ control.slug }}" target="_blank" rel="noopener">See {{ control.code }} in the framework<span class="visually-hidden"> (opens in a new tab)</span></a></p>
              </div>
            </li>
          {% endfor %}
        </ul>
      </section>
    {% endfor %}
  {% endfor %}

  <section class="sa-panel sa-radar" id="sa-radar" aria-labelledby="sa-radar-title" hidden>
    <div class="sa-panel-head">
      <h2 id="sa-radar-title">Your radar chart</h2>
      <span class="sa-panel-avg">average score per practice</span>
      <button type="button" class="sa-icon-btn" data-close aria-label="Close" title="Close">&times;</button>
    </div>
    <div class="sa-radar-pick" id="sa-radar-pick">
      <ol class="sa-radar-slots" id="sa-radar-slots" aria-label="Lines on the chart"></ol>
      <button type="button" class="sa-text-btn" id="sa-radar-add">+ Compare a standard</button>
    </div>
    <template id="sa-radar-slot">
      <li class="sa-radar-slot">
        <i class="sa-radar-swatch" aria-hidden="true"></i>
        <select aria-label="Show scores for">
          <option value="all">All P-SSCRM controls</option>
          {% for fw in site.data.frameworks %}{% if fw[0] != "p-sscrm" %}{% assign fw_key = fw[0] %}{% assign fw_n = 0 %}{% for c in site.controls %}{% if c.frameworks[fw_key] %}{% assign fw_n = fw_n | plus: 1 %}{% endif %}{% endfor %}{% if fw_n > 0 %}
          <option value="{{ fw_key }}" title="{{ fw[1].full_name | escape }}">{{ fw[1].name }}</option>{% endif %}{% endif %}{% endfor %}
        </select>
        <span class="sa-radar-slot-sum" data-sum></span>
        <button type="button" class="sa-icon-btn" data-remove-slot aria-label="Remove this line" title="Remove">&times;</button>
      </li>
    </template>
    <div class="sa-radar-body">
      <div class="sa-radar-fig">
        <svg id="sa-radar-svg" class="sa-radar-svg" viewBox="-150 -140 300 280" role="img" aria-label="Radar chart of your average score for each practice"></svg>
        <div class="sa-radar-tip" id="sa-radar-tip" role="presentation" hidden></div>
        <p class="sa-radar-legend" aria-hidden="true">
          <span><i class="sa-key"></i> All controls scored</span>
          <span><i class="sa-key is-partial"></i> Some not scored yet</span>
        </p>
      </div>
      <div>
        <p class="sa-radar-note">Practices with no scored controls sit at the centre and are marked "not scored".</p>
        <p class="sa-radar-note" id="sa-radar-fw-note" hidden>For a standard, each practice averages only the P-SSCRM controls that map to it; practices with none are marked "not in this standard". A mapping shows the two cover related ground, not that meeting one meets the other, so this is not a compliance score.</p>
        <ul class="sa-radar-list" id="sa-radar-list"></ul>
        <div class="sa-radar-table-wrap" id="sa-radar-table" hidden></div>
      </div>
    </div>
  </section>
</div>
<script src="{{ "/static/js/self-assessment.js" | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
