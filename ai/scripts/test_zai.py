
import os
import sys
import time
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI, RateLimitError

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")

api_key = os.getenv("ZAI_API_KEY")

if not api_key:
    print("ERROR: ZAI_API_KEY is missing.")
    sys.exit(1)

client = OpenAI(
    api_key=api_key,
    base_url="https://api.z.ai/api/paas/v4",
    timeout=60.0,
    max_retries=0,
)

print("Connecting to Z.ai...")

for attempt in range(1, 6):
    try:
        response = client.chat.completions.create(
            model="glm-4.7-flash",
            messages=[
                {"role": "user", "content": "Hello! Reply briefly."}
            ],
            stream=False,
        )

        print("\nSUCCESS: Z.ai API is working!")
        print("Model response:")
        print(response.choices[0].message.content)
        sys.exit(0)

    except RateLimitError as e:
        print(f"\nAttempt {attempt}/5: Rate limit or server overload.")

        if attempt == 5:
            print("FAILED: Z.ai is still returning HTTP 429.")
            print(e)
            sys.exit(1)

        delay = 2 ** attempt
        print(f"Retrying in {delay} seconds...")
        time.sleep(delay)

    except Exception as e:
        print("\nFAILED: Z.ai API request failed.")
        print(f"Error type: {type(e).__name__}")
        print(f"Error details: {e}")
        sys.exit(1)
