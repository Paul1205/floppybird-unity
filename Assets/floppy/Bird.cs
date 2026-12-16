using UnityEngine;
using UnityEngine.SceneManagement;

// Ported from UnityScript (Bird.js). Field names and types are unchanged so the
// values saved in level1.unity keep applying; the .meta GUID is also unchanged.
public class Bird : MonoBehaviour
{
    public float thrust = 15000;
    public int acceleration = 10000;
    public int topSpeed = 10000;
    public int score = 0;

    private Rigidbody rb;

    void Start()
    {
        rb = GetComponent<Rigidbody>();
        score = 0;
    }

    void Update()
    {
        rb.AddRelativeForce(Vector3.forward * acceleration * Time.deltaTime);

        if (Input.GetButtonDown("Jump"))
        {
            rb.AddForce(transform.up * thrust * Time.deltaTime);
        }

        if (Velocity.magnitude > topSpeed)
        {
            Velocity = Velocity.normalized * topSpeed;
        }
    }

    // Rigidbody.velocity was renamed to linearVelocity in Unity 6.
    private Vector3 Velocity
    {
#if UNITY_6000_0_OR_NEWER
        get { return rb.linearVelocity; }
        set { rb.linearVelocity = value; }
#else
        get { return rb.velocity; }
        set { rb.velocity = value; }
#endif
    }

    void OnCollisionEnter(Collision col)
    {
        SceneManager.LoadScene("level1");
    }

    void OnTriggerEnter(Collider col)
    {
        if (col.gameObject.CompareTag("Score"))
        {
            score++;
        }
        else
        {
            Debug.Log("Triggered");
        }
    }
}
