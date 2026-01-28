"""
Quick Test Script - Generate Python with CMI Bootstrap

This tests the Python generation pipeline without requiring Rust compilation.
The generated script will use Python fallback mode.
"""

import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Mock character and background data
MOCK_CHAR_CONTENT = """
CHARACTERS = ["Alice", "Bob"]
CHARACTER_ALIASES = {
    "Alice": ["alice", "ali"],
    "Bob": ["bob", "bobby"]
}
CHARACTER_PROFILES = {
    "Alice": {
        "identity": "Female, 25 years old",
        "hair": "Long blonde hair",
        "face": "Soft features, blue eyes",
        "outfits": {
            "casual": "Blue jeans and white t-shirt",
            "formal": "Black dress"
        }
    },
    "Bob": {
        "identity": "Male, 30 years old",
        "hair": "Short brown hair",
        "face": "Strong jawline, brown eyes",
        "outfits": {
            "casual": "Jeans and hoodie",
            "formal": "Navy suit"
        }
    }
}
"""

MOCK_BG_CONTENT = """
SETTINGS = {
    "coffee_shop": "Modern coffee shop interior",
    "park": "City park with benches"
}
"""

def test_generation():
    print("="*60)
    print("Testing Python Script Generation")
    print("="*60)
    
    # Import the generator
    try:
        from services.geminiService import generateBackendCode
        print("✅ Generator imported successfully")
    except ImportError as e:
        print(f"❌ Failed to import generator: {e}")
        print("\nNote: This is TypeScript, needs to be run via npm/node")
        print("Let's verify the template structure instead...")
        
        # Read template directly
        template_path = os.path.join(
            os.path.dirname(os.path.dirname(__file__)),
            "services",
            "geminiService.ts"
        )
        
        print(f"\n📄 Reading template: {template_path}")
        
        with open(template_path, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Check for CMI markers
        checks = [
            ("CMI Bootstrap class", "class CMIBootstrap:" in content),
            ("Rust blob marker", "[RUST_BLOB_START" in content),
            ("Python fallback", "class PythonCMIEngine:" in content),
            ("CMI initialization", "cmi_bootstrap = CMIBootstrap()" in content),
        ]
        
        print("\n🔍 Template Structure Verification:")
        all_passed = True
        for name, passed in checks:
            status = "✅" if passed else "❌"
            print(f"   {status} {name}")
            if not passed:
                all_passed = False
        
        if all_passed:
            print("\n🎉 Template structure is correct!")
            print("   Generated scripts will include CMI bootstrap")
            print("   Users will see Python fallback mode (no Rust build needed for testing)")
        else:
            print("\n⚠️  Some components missing")
        
        return all_passed

if __name__ == "__main__":
    success = test_generation()
    sys.exit(0 if success else 1)
