suite('text', function() {

  function fromLatex(latex) {
    var block = latexMathParser.parse(latex);
    block.jQize();

    return block;
  }

  function assertSplit(jQ, prev, next) {
    var dom = jQ[0];

    if (prev) {
      assert.ok(dom.previousSibling instanceof Text);
      assert.equal(prev, dom.previousSibling.data);
    }
    else {
      assert.ok(!dom.previousSibling);
    }

    if (next) {
      assert.ok(dom.nextSibling instanceof Text);
      assert.equal(next, dom.nextSibling.data);
    }
    else {
      assert.ok(!dom.nextSibling);
    }
  }

  test('changes the text nodes as the cursor moves around', function() {
    var block = fromLatex('\\text{abc}');
    var ctrlr = Controller({ __options: 0 }, block);
    var cursor = ctrlr.cursor.insAtRightEnd(block);

    ctrlr.moveLeft();
    assertSplit(cursor.jQ, 'abc', null);

    ctrlr.moveLeft();
    assertSplit(cursor.jQ, 'ab', 'c');

    ctrlr.moveLeft();
    assertSplit(cursor.jQ, 'a', 'bc');

    ctrlr.moveLeft();
    assertSplit(cursor.jQ, null, 'abc');

    ctrlr.moveRight();
    assertSplit(cursor.jQ, 'a', 'bc');

    ctrlr.moveRight();
    assertSplit(cursor.jQ, 'ab', 'c');

    ctrlr.moveRight();
    assertSplit(cursor.jQ, 'abc', null);
  });

  suite('blur and deletion in text blocks (MONOLITH-UI-8JNF)', function() {
    var mq, rootBlock, cursor;

    setup(function() {
      mq = MathQuill.MathField($('<span></span>').appendTo('#mock')[0]);
      rootBlock = mq.__controller.root;
      cursor = mq.__controller.cursor;
    });

    teardown(function() {
      $(mq.el()).remove();
    });

    test('backspacing through an entire text block removes it without crashing', function() {
      mq.latex('1+\\text{x}');

      // Enter text block at right end
      mq.keystroke('Backspace');
      var textBlock = rootBlock.ends[R];
      assert.equal(cursor.parent, textBlock);
      assert.equal(cursor[L].text, 'x');

      // Delete the only character; text block is now empty
      mq.keystroke('Backspace');
      assert.ok(textBlock.isEmpty());

      // Exit the empty text block via deleteOutOf (triggers TextBlock::blur)
      mq.keystroke('Backspace');
      assert.equal(cursor.parent, rootBlock);
      assert.equal(cursor[L], textBlock);
      assert.ok(textBlock.isEmpty(), 'empty text block must stay empty on blur');
      assert.equal(mq.latex(), '1+\\text{}');

      // Delete the now-empty text block itself
      mq.keystroke('Backspace');
      assert.equal(mq.latex(), '1+');

      // Continuing to backspace works normally
      mq.keystroke('Backspace');
      assert.equal(mq.latex(), '1');
    });

    test('moving left out of a text block preserves its TextPiece and allows backspace', function() {
      mq.latex('\\text{abc}');

      // Move to the left end inside the text block, then move left out of it
      mq.keystroke('Left Left Left Left');
      var textBlock = rootBlock.ends[L];
      assert.equal(cursor.parent, textBlock);
      assert.equal(cursor[L], 0);
      assert.equal(cursor[R].text, 'abc');

      mq.keystroke('Left');
      assert.equal(cursor.parent, rootBlock);
      assert.equal(mq.latex(), '\\text{abc}');
      assert.equal(textBlock.ends[L].text, 'abc');
      assert.ok(textBlock.ends[L].dom instanceof Text);

      // Re-enter from the left, move right, and backspace
      mq.keystroke('Right Right Backspace');
      assert.equal(mq.latex(), '\\text{bc}');
    });

    test('blurring from the middle of a text block fuses all text without dropping trailing characters', function() {
      mq.latex('\\text{abc}');
      mq.keystroke('Left Left');
      var textBlock = rootBlock.ends[L];
      assert.equal(cursor.parent, textBlock);
      assert.equal(cursor[L].text, 'ab');
      assert.equal(cursor[R].text, 'c');

      cursor.insAtRightEnd(rootBlock);
      assert.equal(mq.latex(), '\\text{abc}');
      assert.equal(textBlock.ends[L], textBlock.ends[R]);
      assert.equal(textBlock.ends[L].text, 'abc');
      assert.ok(textBlock.ends[L].dom instanceof Text);
    });

    test('blurring an empty text block with hidden cursor does not throw', function() {
      mq.latex('\\text{a}');
      mq.keystroke('Backspace Backspace');
      var textBlock = rootBlock.ends[L];
      assert.ok(textBlock.isEmpty());

      cursor.hide().parent.blur();
      assert.ok(textBlock.isEmpty());
      assert.equal(mq.latex(), '\\text{}');
    });

    test('parsing and seeking an empty \\text{} block does not throw', function() {
      mq.latex('\\text{}');
      var textBlock = rootBlock.ends[L];
      assert.ok(textBlock.isEmpty());
      assert.equal(mq.latex(), '\\text{}');

      mq.__controller.seek(textBlock.jQ, 0, 0);
      assert.equal(cursor.parent, textBlock);
      mq.typedText('z');
      assert.equal(mq.latex(), '\\text{z}');
    });

    test('selecting out of a text block does not corrupt its TextPiece with the selection span', function() {
      mq.latex('\\text{abc}');
      mq.keystroke('Left Shift-Left Shift-Left Shift-Left');
      var textBlock = rootBlock.ends[L];
      assert.equal(cursor.parent, textBlock);

      // Extend selection out of the text block while mq-selection is still in the DOM
      mq.keystroke('Shift-Left');
      assert.equal(cursor.parent, rootBlock);
      assert.equal(mq.latex(), '\\text{abc}');
      assert.equal(textBlock.ends[L].text, 'abc');
      assert.ok(textBlock.ends[L].dom instanceof Text);

      mq.keystroke('Backspace');
      assert.equal(mq.latex(), '');
    });

    test('window blur while text inside a text block is selected preserves selection and text', function() {
      mq.latex('\\text{abc}');
      mq.keystroke('Left Left Shift-Left');
      assert.equal(cursor.selection.join('latex'), 'b');

      // Simulate windowBlur: selection stays in DOM while cursor hides and parent blurs
      cursor.selection.jQ.addClass('mq-blur');
      cursor.hide().parent.blur();

      assert.equal(mq.latex(), '\\text{abc}');
      mq.keystroke('Backspace');
      assert.equal(mq.latex(), '\\text{ac}');
    });

    test('TextPiece::deleteTowards removes a piece with missing text instead of throwing', function() {
      mq.latex('\\text{a}');
      mq.keystroke('Left');
      var textPc = cursor[L];
      textPc.text = undefined;

      textPc.deleteTowards(L, cursor);
      assert.equal(cursor[L], 0);
      assert.ok(cursor.parent.isEmpty());
    });
  });
});
