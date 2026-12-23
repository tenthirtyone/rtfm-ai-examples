# Episode 01 — commands and recorded examples

[Setup and walkthrough](README.md)

Run commands from `episodes/01-prompt-engineering` after configuring `.env`. These are the commands and responses captured for the video, not guaranteed outputs or new API results. Each execution makes a separate API request.

## Ask AI to write the prompt

```sh
npm run --silent prompt -- "I want an agent to explain prompt engineering to me in two sentences. What prompt would you send them to get them to provide that answer?"
```

Recorded response:

> “Explain prompt engineering in exactly two sentences using simple, beginner-friendly language. Define what it is in the first sentence and explain why it matters in the second.”

## Try the suggested prompt

```sh
npm run --silent prompt -- "Explain prompt engineering in exactly two sentences using simple, beginner-friendly language. Define what it is in the first sentence and explain why it matters in the second."
```

Recorded response:

> Prompt engineering is the practice of writing clear instructions or questions to get better answers from an AI. It matters because it helps the AI understand what you want and give you more useful and accurate responses.

## Ask for a prompt about limitations

```sh
npm run --silent prompt -- "Now I want an agent to explain the limitations of prompt engineering. I still want a response in only 2 sentences. What prompt would you send them to get them to provide that answer?"
```

Recorded response:

> “Explain the key limitations of prompt engineering, including why it cannot fully overcome an AI model’s inherent constraints or guarantee accurate and consistent outputs. Respond in exactly two clear, concise sentences using language accessible to a non-technical audience.”

## Try the limitations prompt

```sh
npm run --silent prompt -- "Explain the key limitations of prompt engineering, including why it cannot fully overcome an AI model’s inherent constraints or guarantee accurate and consistent outputs. Respond in exactly two clear, concise sentences using language accessible to a non-technical audience."
```

Recorded response:

> A well-written prompt can guide an AI’s response, but it can’t fill every gap in the AI’s knowledge or overcome limits in its reasoning. Even with clear instructions, the AI can make mistakes or give different answers to the same question.

## Ask about earlier context

```sh
npm run --silent prompt -- "What about context? Do you have any history/context into the previous questions I just asked you? Respond in only two sentences."
```

Recorded response:

> I can see the messages in our current conversation, but I don’t see any questions before this one. If you asked them in another chat, I don’t have that context here.

## Ask about context engineering

```sh
npm run --silent prompt -- "Answer in two short sentences - What is context engineering in AI?"
```

Recorded response:

> Context engineering is the practice of selecting and organizing the information an AI model receives to perform a task. It includes managing prompts, instructions, memory, and relevant data to improve the accuracy and usefulness of responses.

## Ask why conversation needs context

```sh
npm run --silent prompt -- "Explain the statelessness of AI API calls to an LLM and the necessity of context to have a coherent, ongoing, conversation. Only use 2 sentences to reply"
```

Recorded response:

> LLM API calls are typically stateless, meaning the model has no inherent memory of previous requests or responses. To maintain a coherent, ongoing conversation, relevant context, such as conversation history or a summary of prior exchanges, must be provided with each new request.

## Repeat the same prompt three times

The recorded prompt below includes its original spelling and an incorrect premise about idempotency. The experiment demonstrates output variability; it is not an idempotency test. Keep that distinction when interpreting the answers.

Run this identical command three times:

```sh
npm run --silent prompt -- "Why doesn't idemopotency apply here? Why does the some question/input to an LLM not generate the same, identical output each time? Use only 2 sentences to respond"
```

### Recorded run 1

> Idempotency means that repeating an operation has the same effect as performing it once, not necessarily that it produces identical outputs. LLMs generate responses by probabilistically selecting tokens, so the same input can produce different outputs due to sampling randomness and computational nondeterminism.

### Recorded run 2

> Idempotency means that repeating an operation has no additional effect on the system’s state, not necessarily that it produces identical outputs. LLMs generate text probabilistically by sampling from possible next tokens, so the same input can produce different outputs each time.

### Recorded run 3

> Idempotency means that repeating an operation has the same effect, not necessarily that it produces an identical response. LLMs typically use probabilistic sampling to select each next token, so the same input can produce different outputs even under identical conditions.

For a clearer version of the question, try:

```sh
npm run --silent prompt -- "Why can the same prompt to an LLM produce different wording across runs? Explain determinism in two sentences."
```

Compare the claims as well as the wording. Similar text can be wrong, and different text can express the same idea.
